from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from bson import ObjectId
import secrets

ROOT_DIR = Path(__file__).parent

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user["_id"])
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    subscription_plan: Optional[str] = None

class FoodCourt(BaseModel):
    id: str
    name: str
    description: str
    image: str
    is_open: bool

class MenuItem(BaseModel):
    id: str
    food_court_id: str
    food_court_name: str
    name: str
    description: str
    category: str
    price: float
    image: str
    is_available: bool
    veg: bool

class CartItem(BaseModel):
    menu_item_id: str
    quantity: int

class OrderItem(BaseModel):
    menu_item_id: str
    menu_item_name: str
    quantity: int
    price: float

class CreateOrderRequest(BaseModel):
    items: List[OrderItem]
    delivery_address: str
    special_instructions: Optional[str] = None

class Order(BaseModel):
    id: str
    user_id: str
    user_name: str
    items: List[OrderItem]
    total_amount: float
    delivery_address: str
    special_instructions: Optional[str]
    status: str
    created_at: str
    updated_at: str

class SubscriptionPlan(BaseModel):
    id: str
    name: str
    price: float
    duration_days: int
    benefits: List[str]

class SubscribeRequest(BaseModel):
    plan_id: str

@api_router.post("/auth/register")
async def register(request: RegisterRequest, response: Response):
    email = request.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(request.password)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "name": request.name,
        "role": "user",
        "subscription_plan": None,
        "credits": 100,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": email, "name": request.name, "role": "user", "subscription_plan": None, "credits": 100}

@api_router.post("/auth/login")
async def login(request: LoginRequest, response: Response):
    email = request.email.lower()
    identifier = f"{email}"
    
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("failed_attempts", 0) >= 5:
        lockout_time = attempt.get("lockout_until")
        if lockout_time and datetime.now(timezone.utc) < lockout_time:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")
    
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(request.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"failed_attempts": 1}, "$set": {"lockout_until": datetime.now(timezone.utc) + timedelta(minutes=15)}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {
        "id": user_id,
        "email": user["email"],
        "name": user["name"],
        "role": user.get("role", "user"),
        "subscription_plan": user.get("subscription_plan")
    }

@api_router.post("/auth/logout")
async def logout(response: Response, user: dict = Depends(get_current_user)):
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="refresh_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        user_id = str(user["_id"])
        access_token = create_access_token(user_id, user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

@api_router.post("/auth/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    email = request.email.lower()
    user = await db.users.find_one({"email": email})
    if not user:
        return {"message": "If email exists, reset link will be sent"}
    
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({
        "token": token,
        "user_id": user["_id"],
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
        "used": False
    })
    
    reset_link = f"http://localhost:3000/reset-password?token={token}"
    print(f"Password reset link: {reset_link}")
    
    return {"message": "If email exists, reset link will be sent"}

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    token_doc = await db.password_reset_tokens.find_one({"token": request.token})
    if not token_doc or token_doc.get("used") or datetime.now(timezone.utc) > token_doc["expires_at"]:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    
    hashed = hash_password(request.new_password)
    await db.users.update_one({"_id": token_doc["user_id"]}, {"$set": {"password_hash": hashed}})
    await db.password_reset_tokens.update_one({"token": request.token}, {"$set": {"used": True}})
    
    return {"message": "Password reset successfully"}

@api_router.get("/food-courts", response_model=List[FoodCourt])
async def get_food_courts():
    courts = await db.food_courts.find({}, {"_id": 0}).to_list(100)
    return courts

@api_router.get("/menu-items", response_model=List[MenuItem])
async def get_menu_items(food_court_id: Optional[str] = None, category: Optional[str] = None, search: Optional[str] = None):
    query = {}
    if food_court_id:
        query["food_court_id"] = food_court_id
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    items = await db.menu_items.find(query, {"_id": 0}).to_list(500)
    return items

@api_router.get("/categories")
async def get_categories():
    categories = await db.menu_items.distinct("category")
    return {"categories": categories}

@api_router.post("/orders", response_model=Order)
async def create_order(request: CreateOrderRequest, user: dict = Depends(get_current_user)):
    total = sum(item.price * item.quantity for item in request.items)
    
    order_id = str(uuid.uuid4())
    order_doc = {
        "id": order_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "items": [item.dict() for item in request.items],
        "total_amount": total,
        "delivery_address": request.delivery_address,
        "special_instructions": request.special_instructions,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    result = await db.orders.insert_one(order_doc)
    order_doc.pop("_id", None)
    
    return order_doc

@api_router.get("/orders", response_model=List[Order])
async def get_orders(user: dict = Depends(get_current_user)):
    query = {} if user["role"] == "admin" else {"user_id": user["id"]}
    orders_cursor = db.orders.find(query).sort("created_at", -1)
    orders = await orders_cursor.to_list(100)
    
    for order in orders:
        if "_id" in order:
            if "id" not in order:
                order["id"] = str(order["_id"])
            order.pop("_id", None)
    
    return orders

@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        try:
            order = await db.orders.find_one({"_id": ObjectId(order_id)})
        except:
            pass
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if user["role"] != "admin" and order["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if "_id" in order:
        if "id" not in order:
            order["id"] = str(order["_id"])
        order.pop("_id", None)
    
    return order

@api_router.patch("/orders/{order_id}/status")
async def update_order_status(order_id: str, status: str, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    valid_statuses = ["pending", "preparing", "ready", "delivered", "cancelled"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    result = await db.orders.update_one(
        {"id": order_id},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return {"message": "Order status updated"}

@api_router.get("/recommendations", response_model=List[MenuItem])
async def get_recommendations(user: dict = Depends(get_current_user)):
    user_orders = await db.orders.find({"user_id": user["id"]}).to_list(100)
    
    item_frequency = {}
    for order in user_orders:
        for item in order.get("items", []):
            item_id = item["menu_item_id"]
            item_frequency[item_id] = item_frequency.get(item_id, 0) + 1
    
    if item_frequency:
        sorted_items = sorted(item_frequency.items(), key=lambda x: x[1], reverse=True)
        top_item_ids = [item[0] for item in sorted_items[:3]]
        
        recommendations = await db.menu_items.find({"id": {"$in": top_item_ids}}, {"_id": 0}).to_list(10)
        if recommendations:
            return recommendations
    
    popular = await db.menu_items.find({"is_available": True}, {"_id": 0}).limit(6).to_list(6)
    return popular

@api_router.get("/subscription-plans", response_model=List[SubscriptionPlan])
async def get_subscription_plans():
    plans = await db.subscription_plans.find({}, {"_id": 0}).to_list(10)
    return plans

@api_router.post("/subscribe")
async def subscribe(request: SubscribeRequest, user: dict = Depends(get_current_user)):
    plan = await db.subscription_plans.find_one({"id": request.plan_id})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$set": {"subscription_plan": plan["name"], "subscription_expires_at": datetime.now(timezone.utc) + timedelta(days=plan["duration_days"])}}
    )
    
    return {"message": f"Subscribed to {plan['name']} plan successfully"}

@api_router.get("/admin/stats")
async def get_admin_stats(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    total_orders = await db.orders.count_documents({})
    total_users = await db.users.count_documents({"role": "user"})
    total_revenue = 0
    
    orders = await db.orders.find({}).to_list(1000)
    for order in orders:
        total_revenue += order.get("total_amount", 0)
    
    pending_orders = await db.orders.count_documents({"status": "pending"})
    
    return {
        "total_orders": total_orders,
        "total_users": total_users,
        "total_revenue": total_revenue,
        "pending_orders": pending_orders
    }

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

async def seed_admin(db):
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@lazyeats.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "name": "Admin",
            "role": "admin",
            "subscription_plan": None,
            "credits": 9999,
            "created_at": datetime.now(timezone.utc)
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({" email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

async def seed_food_data():
    courts_count = await db.food_courts.count_documents({})
    if courts_count == 0:
        food_courts = [
            {"id": "fc1", "name": "Oven Express", "description": "Fresh bakery and fast food", "image": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800", "is_open": True, "rating": 4.5},
            {"id": "fc2", "name": "Kitchette", "description": "Multi-cuisine restaurant", "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800", "is_open": True, "rating": 4.7},
            {"id": "fc3", "name": "Hangouts", "description": "Casual dining and snacks", "image": "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800", "is_open": True, "rating": 4.3},
            {"id": "fc4", "name": "Dominos", "description": "Pizza delivery at LPU", "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800", "is_open": True, "rating": 4.6},
            {"id": "fc5", "name": "Hungry Pandas", "description": "Chinese and Asian cuisine", "image": "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800", "is_open": True, "rating": 4.4},
            {"id": "fc6", "name": "Amul Ice Creams", "description": "Ice creams and desserts", "image": "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800", "is_open": True, "rating": 4.8},
            {"id": "fc7", "name": "Subway", "description": "Fresh sandwiches and salads", "image": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800", "is_open": True, "rating": 4.5},
            {"id": "fc8", "name": "KFC", "description": "Fried chicken specialists", "image": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=800", "is_open": True, "rating": 4.6},
            {"id": "fc9", "name": "Cafe Coffee Day", "description": "Coffee and beverages", "image": "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800", "is_open": True, "rating": 4.2},
            {"id": "fc10", "name": "Biryani House", "description": "Authentic biryani and Mughlai", "image": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800", "is_open": True, "rating": 4.9}
        ]
        await db.food_courts.insert_many(food_courts)
    
    items_count = await db.menu_items.count_documents({})
    if items_count == 0:
        menu_items = [
            {"id": "item1", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Veg Puff", "description": "Crispy puff with spiced potato filling", "category": "Bakery", "price": 35.0, "image": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500", "prep_video": "https://www.youtube.com/embed/8bAPp8qSii8", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 65, "calories": 220, "protein": "4g", "carbs": "28g", "fat": "10g", "fiber": "2g", "ingredients": ["Refined flour", "Potatoes", "Green peas", "Spices (turmeric, cumin, coriander)", "Vegetable oil", "Salt"], "allergens": ["Gluten"], "nutritional_benefits": "Good source of carbohydrates for quick energy", "health_tags": ["Vegetarian", "Contains Fiber"]},
            {"id": "item2", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Chicken Patty", "description": "Flaky pastry with juicy chicken", "category": "Bakery", "price": 60.0, "image": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=500", "prep_video": "https://www.youtube.com/embed/xqQHFdTKOq8", "is_available": True, "veg": False, "prep_time": "7 mins", "health_score": 58, "calories": 280, "protein": "12g", "carbs": "24g", "fat": "15g", "fiber": "1g", "ingredients": ["Chicken breast", "Refined flour", "Onions", "Garlic", "Black pepper", "Vegetable oil", "Butter"], "allergens": ["Gluten", "Dairy"], "nutritional_benefits": "High in protein for muscle building", "health_tags": ["Protein Rich", "Non-Vegetarian"]},
            {"id": "item3", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Garlic Bread", "description": "Toasted bread with garlic butter", "category": "Bakery", "price": 80.0, "image": "https://images.unsplash.com/photo-1573140401552-3fab0b24306f?w=500", "prep_video": "https://www.youtube.com/embed/W2Dv37xQMXU", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 55, "calories": 180, "protein": "5g", "carbs": "22g", "fat": "8g", "fiber": "2g", "ingredients": ["Bread", "Butter", "Garlic", "Parsley", "Salt", "Olive oil"], "allergens": ["Gluten", "Dairy"], "nutritional_benefits": "Garlic has antibacterial properties", "health_tags": ["Vegetarian", "Contains Antioxidants"]},
            
            {"id": "item4", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Paneer Tikka", "description": "Grilled cottage cheese with spices", "category": "Indian", "price": 180.0, "image": "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=500", "prep_video": "https://www.youtube.com/embed/g530xRhzGFU", "is_available": True, "veg": True, "prep_time": "15 mins", "health_score": 75, "calories": 250, "protein": "15g", "carbs": "12g", "fat": "16g", "fiber": "3g", "ingredients": ["Paneer (cottage cheese)", "Yogurt", "Bell peppers", "Onions", "Ginger-garlic paste", "Tandoori spices", "Lemon juice", "Cream"], "allergens": ["Dairy"], "nutritional_benefits": "Excellent source of protein and calcium", "health_tags": ["Vegetarian", "High Protein", "Calcium Rich", "Grilled"]},
            {"id": "item5", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Butter Chicken", "description": "Creamy tomato-based chicken curry", "category": "Indian", "price": 220.0, "image": "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=500", "prep_video": "https://www.youtube.com/embed/a03U45jFxOI", "is_available": True, "veg": False, "prep_time": "20 mins", "health_score": 62, "calories": 380, "protein": "28g", "carbs": "18g", "fat": "22g", "fiber": "4g", "ingredients": ["Chicken", "Tomatoes", "Butter", "Cream", "Onions", "Cashews", "Garam masala", "Kasuri methi", "Ginger-garlic"], "allergens": ["Dairy", "Tree Nuts"], "nutritional_benefits": "Rich in protein and vitamin A from tomatoes", "health_tags": ["Protein Rich", "Contains Lycopene"]},
            {"id": "item6", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Dal Makhani", "description": "Creamy black lentils cooked overnight", "category": "Indian", "price": 150.0, "image": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500", "prep_video": "https://www.youtube.com/embed/VswVU0KBv44", "is_available": True, "veg": True, "prep_time": "10 mins", "health_score": 82, "calories": 210, "protein": "12g", "carbs": "28g", "fat": "6g", "fiber": "8g", "ingredients": ["Black lentils (urad dal)", "Red kidney beans", "Tomatoes", "Butter", "Cream", "Ginger-garlic", "Cumin", "Coriander"], "allergens": ["Dairy"], "nutritional_benefits": "High in protein, fiber and iron", "health_tags": ["Vegetarian", "High Fiber", "Iron Rich", "Protein Rich"]},
            
            {"id": "item7", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "Veg Burger", "description": "Crispy veg patty with fresh veggies", "category": "Burgers", "price": 90.0, "image": "https://images.unsplash.com/photo-1520072959219-c595dc870360?w=500", "prep_video": "https://www.youtube.com/embed/ryq2LHRu6K0", "is_available": True, "veg": True, "prep_time": "8 mins", "health_score": 68, "calories": 320, "protein": "10g", "carbs": "42g", "fat": "12g", "fiber": "5g", "ingredients": ["Burger bun", "Veggie patty (potato, peas, carrots)", "Lettuce", "Tomato", "Onion", "Cheese", "Mayonnaise", "Ketchup"], "allergens": ["Gluten", "Dairy", "Soy"], "nutritional_benefits": "Contains vitamins from fresh vegetables", "health_tags": ["Vegetarian", "Contains Vegetables"]},
            {"id": "item8", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "Chicken Burger", "description": "Grilled chicken with cheese", "category": "Burgers", "price": 120.0, "image": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500", "prep_video": "https://www.youtube.com/embed/sL6FHr_nArc", "is_available": True, "veg": False, "prep_time": "10 mins", "health_score": 64, "calories": 420, "protein": "32g", "carbs": "38g", "fat": "18g", "fiber": "3g", "ingredients": ["Burger bun", "Grilled chicken breast", "Lettuce", "Tomato", "Cheese", "Mayonnaise", "Pickles"], "allergens": ["Gluten", "Dairy", "Eggs"], "nutritional_benefits": "High protein from grilled chicken", "health_tags": ["Protein Rich", "Grilled"]},
            {"id": "item9", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "French Fries", "description": "Crispy golden fries with seasoning", "category": "Snacks", "price": 70.0, "image": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500", "prep_video": "https://www.youtube.com/embed/cHd06uGjdIU", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 48, "calories": 365, "protein": "4g", "carbs": "48g", "fat": "17g", "fiber": "4g", "ingredients": ["Potatoes", "Vegetable oil", "Salt", "Seasoning"], "allergens": [], "nutritional_benefits": "Source of potassium and vitamin C", "health_tags": ["Vegetarian", "Crispy"]},
            
            {"id": "item10", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Margherita Pizza", "description": "Classic cheese pizza with tomato sauce", "category": "Pizza", "price": 299.0, "image": "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=500", "prep_video": "https://www.youtube.com/embed/1-SJGQ2HLp8", "is_available": True, "veg": True, "prep_time": "15 mins", "health_score": 58, "calories": 266, "protein": "11g", "carbs": "33g", "fat": "10g", "fiber": "2g", "ingredients": ["Pizza dough", "Tomato sauce", "Mozzarella cheese", "Basil", "Olive oil", "Oregano"], "allergens": ["Gluten", "Dairy"], "nutritional_benefits": "Calcium from cheese, lycopene from tomatoes", "health_tags": ["Vegetarian", "Contains Calcium"]},
            {"id": "item11", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Peppy Paneer Pizza", "description": "Paneer, capsicum and red paprika", "category": "Pizza", "price": 349.0, "image": "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500", "prep_video": "https://www.youtube.com/embed/sv3TXMSv6Lw", "is_available": True, "veg": True, "prep_time": "15 mins", "health_score": 62, "calories": 290, "protein": "14g", "carbs": "35g", "fat": "12g", "fiber": "3g", "ingredients": ["Pizza dough", "Paneer", "Capsicum", "Red paprika", "Mozzarella cheese", "Tomato sauce", "Spices"], "allergens": ["Gluten", "Dairy"], "nutritional_benefits": "High protein from paneer, vitamins from bell peppers", "health_tags": ["Vegetarian", "Protein Rich", "Contains Vegetables"]},
            {"id": "item12", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Chicken Dominator", "description": "Loaded with chicken chunks", "category": "Pizza", "price": 449.0, "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500", "prep_video": "https://www.youtube.com/embed/nMOVRKJnAKA", "is_available": True, "veg": False, "prep_time": "18 mins", "health_score": 55, "calories": 380, "protein": "24g", "carbs": "36g", "fat": "18g", "fiber": "2g", "ingredients": ["Pizza dough", "Grilled chicken", "Chicken sausage", "Mozzarella cheese", "Tomato sauce", "Onions", "Capsicum"], "allergens": ["Gluten", "Dairy"], "nutritional_benefits": "Very high in protein from chicken", "health_tags": ["Protein Rich", "Non-Vegetarian"]},
            
            {"id": "item13", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Veg Hakka Noodles", "description": "Stir-fried noodles with vegetables", "category": "Chinese", "price": 140.0, "image": "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?w=500", "prep_video": "https://www.youtube.com/embed/nBmlHi87fxQ", "is_available": True, "veg": True, "prep_time": "12 mins", "health_score": 70, "calories": 280, "protein": "8g", "carbs": "42g", "fat": "8g", "fiber": "4g", "ingredients": ["Hakka noodles", "Cabbage", "Carrots", "Capsicum", "Spring onions", "Soy sauce", "Vinegar", "Garlic"], "allergens": ["Gluten", "Soy"], "nutritional_benefits": "Rich in vegetables and antioxidants", "health_tags": ["Vegetarian", "Contains Vegetables", "Stir-fried"]},
            {"id": "item14", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Chicken Fried Rice", "description": "Fried rice with chicken and eggs", "category": "Chinese", "price": 160.0, "image": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500", "prep_video": "https://www.youtube.com/embed/cBWHCE1am1A", "is_available": True, "veg": False, "prep_time": "15 mins", "health_score": 66, "calories": 340, "protein": "18g", "carbs": "45g", "fat": "10g", "fiber": "2g", "ingredients": ["Basmati rice", "Chicken", "Eggs", "Carrots", "Peas", "Spring onions", "Soy sauce", "Garlic", "Ginger"], "allergens": ["Eggs", "Soy"], "nutritional_benefits": "Complete meal with protein, carbs and vegetables", "health_tags": ["Protein Rich", "Balanced Meal"]},
            {"id": "item15", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Manchurian", "description": "Crispy vegetable balls in spicy sauce", "category": "Chinese", "price": 130.0, "image": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500", "prep_video": "https://www.youtube.com/embed/7sRjUDuH7Nk", "is_available": True, "veg": True, "prep_time": "10 mins", "health_score": 60, "calories": 240, "protein": "6g", "carbs": "32g", "fat": "10g", "fiber": "4g", "ingredients": ["Cabbage", "Carrots", "Cauliflower", "Cornflour", "Soy sauce", "Tomato ketchup", "Garlic", "Ginger", "Green chili"], "allergens": ["Gluten", "Soy"], "nutritional_benefits": "Good source of dietary fiber", "health_tags": ["Vegetarian", "Crispy", "Spicy"]},
            
            {"id": "item16", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Vanilla Scoop", "description": "Rich vanilla ice cream", "category": "Desserts", "price": 50.0, "image": "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500", "prep_video": "https://www.youtube.com/embed/HhMKWONAGgE", "is_available": True, "veg": True, "prep_time": "2 mins", "health_score": 45, "calories": 207, "protein": "4g", "carbs": "24g", "fat": "11g", "fiber": "0g", "ingredients": ["Milk", "Cream", "Sugar", "Vanilla extract"], "allergens": ["Dairy"], "nutritional_benefits": "Source of calcium and vitamin D", "health_tags": ["Vegetarian", "Calcium Rich", "Dessert"]},
            {"id": "item17", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Chocolate Sundae", "description": "Chocolate ice cream with toppings", "category": "Desserts", "price": 100.0, "image": "https://images.unsplash.com/photo-1567206563064-6f60f40a2b57?w=500", "prep_video": "https://www.youtube.com/embed/L3B3LQxdCzc", "is_available": True, "veg": True, "prep_time": "3 mins", "health_score": 42, "calories": 320, "protein": "5g", "carbs": "38g", "fat": "16g", "fiber": "2g", "ingredients": ["Chocolate ice cream", "Chocolate sauce", "Whipped cream", "Nuts", "Cherry"], "allergens": ["Dairy", "Tree Nuts"], "nutritional_benefits": "Cocoa contains antioxidants", "health_tags": ["Vegetarian", "Contains Antioxidants", "Dessert"]},
            {"id": "item18", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Butterscotch", "description": "Creamy butterscotch flavor", "category": "Desserts", "price": 60.0, "image": "https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=500", "prep_video": "https://www.youtube.com/embed/YZCvHTNe56c", "is_available": True, "veg": True, "prep_time": "2 mins", "health_score": 46, "calories": 220, "protein": "4g", "carbs": "26g", "fat": "12g", "fiber": "0g", "ingredients": ["Milk", "Cream", "Butterscotch flavoring", "Sugar", "Butterscotch chips"], "allergens": ["Dairy"], "nutritional_benefits": "Calcium for bone health", "health_tags": ["Vegetarian", "Calcium Rich", "Sweet"]},
            
            {"id": "item19", "food_court_id": "fc7", "food_court_name": "Subway", "name": "Veggie Delite Sub", "description": "Fresh vegetables in whole wheat bread", "category": "Sandwiches", "price": 150.0, "image": "https://images.unsplash.com/photo-1553909489-cd47e0907980?w=500", "prep_video": "https://www.youtube.com/embed/y0EtMEMy24w", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 85, "calories": 230, "protein": "9g", "carbs": "44g", "fat": "3g", "fiber": "5g", "ingredients": ["Whole wheat bread", "Lettuce", "Tomatoes", "Cucumbers", "Onions", "Capsicum", "Olives", "Mustard"], "allergens": ["Gluten"], "nutritional_benefits": "Low in fat, high in fiber and vitamins", "health_tags": ["Vegetarian", "Low Fat", "High Fiber", "Fresh Vegetables"]},
            {"id": "item20", "food_court_id": "fc7", "food_court_name": "Subway", "name": "Chicken Teriyaki Sub", "description": "Grilled chicken with teriyaki sauce", "category": "Sandwiches", "price": 200.0, "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=500", "prep_video": "https://www.youtube.com/embed/CfQl2xKIqHs", "is_available": True, "veg": False, "prep_time": "7 mins", "health_score": 72, "calories": 360, "protein": "29g", "carbs": "48g", "fat": "6g", "fiber": "4g", "ingredients": ["Whole wheat bread", "Grilled chicken", "Teriyaki sauce", "Lettuce", "Onions", "Capsicum"], "allergens": ["Gluten", "Soy"], "nutritional_benefits": "High protein, low fat meal", "health_tags": ["Protein Rich", "Low Fat", "Grilled"]},
            
            {"id": "item21", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Chicken Zinger Burger", "description": "Crispy chicken fillet burger", "category": "Burgers", "price": 180.0, "image": "https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=500", "prep_video": "https://www.youtube.com/embed/xW3zEtSFaAQ", "is_available": True, "veg": False, "prep_time": "10 mins", "health_score": 52, "calories": 480, "protein": "28g", "carbs": "42g", "fat": "22g", "fiber": "2g", "ingredients": ["Chicken fillet", "Burger bun", "Lettuce", "Mayonnaise", "Cheese", "Spicy coating"], "allergens": ["Gluten", "Dairy", "Eggs"], "nutritional_benefits": "High in protein", "health_tags": ["Protein Rich", "Crispy", "Spicy"]},
            {"id": "item22", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Popcorn Chicken", "description": "Bite-sized crispy chicken", "category": "Snacks", "price": 130.0, "image": "https://images.unsplash.com/photo-1562967914-608f82629710?w=500", "prep_video": "https://www.youtube.com/embed/BQ5qAfv48Lw", "is_available": True, "veg": False, "prep_time": "8 mins", "health_score": 50, "calories": 290, "protein": "19g", "carbs": "18g", "fat": "16g", "fiber": "1g", "ingredients": ["Chicken pieces", "Seasoned flour", "Spices", "Vegetable oil"], "allergens": ["Gluten"], "nutritional_benefits": "Good protein source", "health_tags": ["Protein Rich", "Crispy"]},
            {"id": "item23", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Hot Wings", "description": "Spicy chicken wings", "category": "Snacks", "price": 160.0, "image": "https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=500", "prep_video": "https://www.youtube.com/embed/BbQgDfj0NI8", "is_available": True, "veg": False, "prep_time": "12 mins", "health_score": 54, "calories": 320, "protein": "22g", "carbs": "12g", "fat": "20g", "fiber": "1g", "ingredients": ["Chicken wings", "Hot sauce", "Butter", "Garlic powder", "Paprika"], "allergens": ["Dairy"], "nutritional_benefits": "Rich in protein and iron", "health_tags": ["Protein Rich", "Spicy", "Crispy"]},
            
            {"id": "item24", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Cappuccino", "description": "Espresso with steamed milk foam", "category": "Beverages", "price": 90.0, "image": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=500", "prep_video": "https://www.youtube.com/embed/bRf5MoNWX6c", "is_available": True, "veg": True, "prep_time": "3 mins", "health_score": 60, "calories": 120, "protein": "6g", "carbs": "10g", "fat": "6g", "fiber": "0g", "ingredients": ["Espresso", "Steamed milk", "Milk foam"], "allergens": ["Dairy"], "nutritional_benefits": "Caffeine boost, calcium from milk", "health_tags": ["Vegetarian", "Energy Boost"]},
            {"id": "item25", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Cold Coffee", "description": "Chilled coffee shake with ice cream", "category": "Beverages", "price": 110.0, "image": "https://images.unsplash.com/photo-1517487881594-2787fef5ebf7?w=500", "prep_video": "https://www.youtube.com/embed/gzxQWpApD4I", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 52, "calories": 250, "protein": "6g", "carbs": "38g", "fat": "9g", "fiber": "0g", "ingredients": ["Coffee", "Milk", "Ice cream", "Sugar", "Ice cubes"], "allergens": ["Dairy"], "nutritional_benefits": "Quick energy from sugar and caffeine", "health_tags": ["Vegetarian", "Refreshing", "Sweet"]},
            {"id": "item26", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Chocolate Frappe", "description": "Blended chocolate coffee drink", "category": "Beverages", "price": 130.0, "image": "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=500", "prep_video": "https://www.youtube.com/embed/RiJpJOJKAA0", "is_available": True, "veg": True, "prep_time": "5 mins", "health_score": 48, "calories": 310, "protein": "7g", "carbs": "45g", "fat": "12g", "fiber": "2g", "ingredients": ["Coffee", "Chocolate syrup", "Milk", "Ice cream", "Whipped cream", "Ice"], "allergens": ["Dairy"], "nutritional_benefits": "Cocoa antioxidants, calcium", "health_tags": ["Vegetarian", "Sweet", "Contains Antioxidants"]},
            
            {"id": "item27", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Hyderabadi Chicken Biryani", "description": "Aromatic basmati rice with tender chicken", "category": "Biryani", "price": 220.0, "image": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500", "prep_video": "https://www.youtube.com/embed/sVl_m4oFo7o", "is_available": True, "veg": False, "prep_time": "25 mins", "health_score": 70, "calories": 420, "protein": "26g", "carbs": "52g", "fat": "12g", "fiber": "3g", "ingredients": ["Basmati rice", "Chicken", "Yogurt", "Onions", "Tomatoes", "Mint", "Saffron", "Biryani spices", "Ghee"], "allergens": ["Dairy"], "nutritional_benefits": "Complete meal with protein, complex carbs and spices", "health_tags": ["Protein Rich", "Aromatic", "Traditional"]},
            {"id": "item28", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Veg Dum Biryani", "description": "Layered rice with mixed vegetables", "category": "Biryani", "price": 180.0, "image": "https://images.unsplash.com/photo-1596796962081-cf7af67d6d90?w=500", "prep_video": "https://www.youtube.com/embed/X_hlQGGiP6o", "is_available": True, "veg": True, "prep_time": "20 mins", "health_score": 78, "calories": 340, "protein": "10g", "carbs": "58g", "fat": "8g", "fiber": "6g", "ingredients": ["Basmati rice", "Mixed vegetables", "Yogurt", "Onions", "Tomatoes", "Mint", "Saffron", "Spices", "Ghee"], "allergens": ["Dairy"], "nutritional_benefits": "High in fiber, vitamins and minerals", "health_tags": ["Vegetarian", "High Fiber", "Aromatic", "Nutritious"]},
            {"id": "item29", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Mutton Biryani", "description": "Succulent mutton pieces with spiced rice", "category": "Biryani", "price": 280.0, "image": "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=500", "prep_video": "https://www.youtube.com/embed/K82-x4o2wPI", "is_available": True, "veg": False, "prep_time": "30 mins", "health_score": 68, "calories": 480, "protein": "30g", "carbs": "50g", "fat": "18g", "fiber": "3g", "ingredients": ["Basmati rice", "Mutton", "Yogurt", "Onions", "Tomatoes", "Mint", "Saffron", "Spices", "Ghee"], "allergens": ["Dairy"], "nutritional_benefits": "Very high in protein and iron", "health_tags": ["Protein Rich", "Iron Rich", "Traditional"]},
            {"id": "item30", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Raita", "description": "Yogurt with cucumber and spices", "category": "Sides", "price": 40.0, "image": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500", "prep_video": "https://www.youtube.com/embed/z6uGmhAWYA8", "is_available": True, "veg": True, "prep_time": "2 mins", "health_score": 88, "calories": 80, "protein": "5g", "carbs": "10g", "fat": "3g", "fiber": "1g", "ingredients": ["Yogurt", "Cucumber", "Cumin", "Coriander", "Salt", "Mint"], "allergens": ["Dairy"], "nutritional_benefits": "Probiotics for gut health, cooling effect", "health_tags": ["Vegetarian", "Probiotic", "Low Calorie", "Refreshing"]}
        ]
        await db.menu_items.insert_many(menu_items)
    
    plans_count = await db.subscription_plans.count_documents({})
    if plans_count == 0:
        plans = [
            {"id": "plan1", "name": "Weekly Pass", "price": 499.0, "duration_days": 7, "benefits": ["15% discount on all orders", "Free delivery on orders above ₹100", "Priority support", "Early access to new items"]},
            {"id": "plan2", "name": "Monthly Pass", "price": 1499.0, "duration_days": 30, "benefits": ["20% discount on all orders", "Free delivery on all orders", "Priority support", "Early access to new items", "Exclusive monthly deals", "Birthday special offer"]},
            {"id": "plan3", "name": "Semester Pass", "price": 4999.0, "duration_days": 120, "benefits": ["25% discount on all orders", "Free delivery on all orders", "Dedicated support line", "Early access to new items", "Exclusive monthly deals", "Birthday special offer", "Refer & earn rewards", "Special event invites"]}
        ]
        await db.subscription_plans.insert_many(plans)
    courts_count = await db.food_courts.count_documents({})
    if courts_count == 0:
        food_courts = [
            {"id": "fc1", "name": "Oven Express", "description": "Fresh bakery and fast food", "image": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800", "is_open": True, "rating": 4.5},
            {"id": "fc2", "name": "Kitchette", "description": "Multi-cuisine restaurant", "image": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800", "is_open": True, "rating": 4.7},
            {"id": "fc3", "name": "Hangouts", "description": "Casual dining and snacks", "image": "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800", "is_open": True, "rating": 4.3},
            {"id": "fc4", "name": "Dominos", "description": "Pizza delivery at LPU", "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800", "is_open": True, "rating": 4.6},
            {"id": "fc5", "name": "Hungry Pandas", "description": "Chinese and Asian cuisine", "image": "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800", "is_open": True, "rating": 4.4},
            {"id": "fc6", "name": "Amul Ice Creams", "description": "Ice creams and desserts", "image": "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800", "is_open": True, "rating": 4.8},
            {"id": "fc7", "name": "Subway", "description": "Fresh sandwiches and salads", "image": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800", "is_open": True, "rating": 4.5},
            {"id": "fc8", "name": "KFC", "description": "Fried chicken specialists", "image": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=800", "is_open": True, "rating": 4.6},
            {"id": "fc9", "name": "Cafe Coffee Day", "description": "Coffee and beverages", "image": "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800", "is_open": True, "rating": 4.2},
            {"id": "fc10", "name": "Biryani House", "description": "Authentic biryani and Mughlai", "image": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800", "is_open": True, "rating": 4.9}
        ]
        await db.food_courts.insert_many(food_courts)
    
    items_count = await db.menu_items.count_documents({})
    if items_count == 0:
        menu_items = [
            {"id": "item1", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Veg Puff", "description": "Crispy puff with spiced potato filling", "category": "Bakery", "price": 35.0, "image": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            {"id": "item2", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Chicken Patty", "description": "Flaky pastry with juicy chicken", "category": "Bakery", "price": 60.0, "image": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "7 mins"},
            {"id": "item3", "food_court_id": "fc1", "food_court_name": "Oven Express", "name": "Garlic Bread", "description": "Toasted bread with garlic butter", "category": "Bakery", "price": 80.0, "image": "https://images.unsplash.com/photo-1573140401552-3fab0b24306f?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            
            {"id": "item4", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Paneer Tikka", "description": "Grilled cottage cheese with spices", "category": "Indian", "price": 180.0, "image": "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "15 mins"},
            {"id": "item5", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Butter Chicken", "description": "Creamy tomato-based chicken curry", "category": "Indian", "price": 220.0, "image": "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "20 mins"},
            {"id": "item6", "food_court_id": "fc2", "food_court_name": "Kitchette", "name": "Dal Makhani", "description": "Creamy black lentils cooked overnight", "category": "Indian", "price": 150.0, "image": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "10 mins"},
            
            {"id": "item7", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "Veg Burger", "description": "Crispy veg patty with fresh veggies", "category": "Burgers", "price": 90.0, "image": "https://images.unsplash.com/photo-1520072959219-c595dc870360?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "8 mins"},
            {"id": "item8", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "Chicken Burger", "description": "Grilled chicken with cheese", "category": "Burgers", "price": 120.0, "image": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "10 mins"},
            {"id": "item9", "food_court_id": "fc3", "food_court_name": "Hangouts", "name": "French Fries", "description": "Crispy golden fries with seasoning", "category": "Snacks", "price": 70.0, "image": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            
            {"id": "item10", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Margherita Pizza", "description": "Classic cheese pizza with tomato sauce", "category": "Pizza", "price": 299.0, "image": "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "15 mins"},
            {"id": "item11", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Peppy Paneer Pizza", "description": "Paneer, capsicum and red paprika", "category": "Pizza", "price": 349.0, "image": "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "15 mins"},
            {"id": "item12", "food_court_id": "fc4", "food_court_name": "Dominos", "name": "Chicken Dominator", "description": "Loaded with chicken chunks", "category": "Pizza", "price": 449.0, "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "18 mins"},
            
            {"id": "item13", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Veg Hakka Noodles", "description": "Stir-fried noodles with vegetables", "category": "Chinese", "price": 140.0, "image": "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "12 mins"},
            {"id": "item14", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Chicken Fried Rice", "description": "Fried rice with chicken and eggs", "category": "Chinese", "price": 160.0, "image": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "15 mins"},
            {"id": "item15", "food_court_id": "fc5", "food_court_name": "Hungry Pandas", "name": "Manchurian", "description": "Crispy vegetable balls in spicy sauce", "category": "Chinese", "price": 130.0, "image": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "10 mins"},
            
            {"id": "item16", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Vanilla Scoop", "description": "Rich vanilla ice cream", "category": "Desserts", "price": 50.0, "image": "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "2 mins"},
            {"id": "item17", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Chocolate Sundae", "description": "Chocolate ice cream with toppings", "category": "Desserts", "price": 100.0, "image": "https://images.unsplash.com/photo-1567206563064-6f60f40a2b57?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "3 mins"},
            {"id": "item18", "food_court_id": "fc6", "food_court_name": "Amul Ice Creams", "name": "Butterscotch", "description": "Creamy butterscotch flavor", "category": "Desserts", "price": 60.0, "image": "https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "2 mins"},
            
            {"id": "item19", "food_court_id": "fc7", "food_court_name": "Subway", "name": "Veggie Delite Sub", "description": "Fresh vegetables in whole wheat bread", "category": "Sandwiches", "price": 150.0, "image": "https://images.unsplash.com/photo-1553909489-cd47e0907980?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            {"id": "item20", "food_court_id": "fc7", "food_court_name": "Subway", "name": "Chicken Teriyaki Sub", "description": "Grilled chicken with teriyaki sauce", "category": "Sandwiches", "price": 200.0, "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "7 mins"},
            
            {"id": "item21", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Chicken Zinger Burger", "description": "Crispy chicken fillet burger", "category": "Burgers", "price": 180.0, "image": "https://images.unsplash.com/photo-1606755962773-d324e0a13086?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "10 mins"},
            {"id": "item22", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Popcorn Chicken", "description": "Bite-sized crispy chicken", "category": "Snacks", "price": 130.0, "image": "https://images.unsplash.com/photo-1562967914-608f82629710?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "8 mins"},
            {"id": "item23", "food_court_id": "fc8", "food_court_name": "KFC", "name": "Hot Wings", "description": "Spicy chicken wings", "category": "Snacks", "price": 160.0, "image": "https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "12 mins"},
            
            {"id": "item24", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Cappuccino", "description": "Espresso with steamed milk foam", "category": "Beverages", "price": 90.0, "image": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "3 mins"},
            {"id": "item25", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Cold Coffee", "description": "Chilled coffee shake with ice cream", "category": "Beverages", "price": 110.0, "image": "https://images.unsplash.com/photo-1517487881594-2787fef5ebf7?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            {"id": "item26", "food_court_id": "fc9", "food_court_name": "Cafe Coffee Day", "name": "Chocolate Frappe", "description": "Blended chocolate coffee drink", "category": "Beverages", "price": 130.0, "image": "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "5 mins"},
            
            {"id": "item27", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Hyderabadi Chicken Biryani", "description": "Aromatic basmati rice with tender chicken", "category": "Biryani", "price": 220.0, "image": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "25 mins"},
            {"id": "item28", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Veg Dum Biryani", "description": "Layered rice with mixed vegetables", "category": "Biryani", "price": 180.0, "image": "https://images.unsplash.com/photo-1596796962081-cf7af67d6d90?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "20 mins"},
            {"id": "item29", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Mutton Biryani", "description": "Succulent mutton pieces with spiced rice", "category": "Biryani", "price": 280.0, "image": "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": False, "prep_time": "30 mins"},
            {"id": "item30", "food_court_id": "fc10", "food_court_name": "Biryani House", "name": "Raita", "description": "Yogurt with cucumber and spices", "category": "Sides", "price": 40.0, "image": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500", "prep_video": "https://www.youtube.com/embed/dQw4w9WgXcQ", "is_available": True, "veg": True, "prep_time": "2 mins"}
        ]
        await db.menu_items.insert_many(menu_items)
    
    plans_count = await db.subscription_plans.count_documents({})
    if plans_count == 0:
        plans = [
            {"id": "plan1", "name": "Weekly Pass", "price": 499.0, "duration_days": 7, "benefits": ["15% discount on all orders", "Free delivery on orders above ₹100", "Priority support", "Early access to new items"]},
            {"id": "plan2", "name": "Monthly Pass", "price": 1499.0, "duration_days": 30, "benefits": ["20% discount on all orders", "Free delivery on all orders", "Priority support", "Early access to new items", "Exclusive monthly deals", "Birthday special offer"]},
            {"id": "plan3", "name": "Semester Pass", "price": 4999.0, "duration_days": 120, "benefits": ["25% discount on all orders", "Free delivery on all orders", "Dedicated support line", "Early access to new items", "Exclusive monthly deals", "Birthday special offer", "Refer & earn rewards", "Special event invites"]}
        ]
        await db.subscription_plans.insert_many(plans)

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)
    await db.login_attempts.create_index("identifier")
    
    await seed_admin(db)
    await seed_food_data()
    
    credentials_content = """# Test Credentials for LazyEats

## Admin Account
- Email: admin@lazyeats.com
- Password: admin123
- Role: admin

## Test User Account
- Register a new user through the UI

## API Endpoints
- Auth: /api/auth/register, /api/auth/login, /api/auth/logout, /api/auth/me
- Food: /api/food-courts, /api/menu-items, /api/categories
- Orders: /api/orders (GET/POST), /api/orders/{id}
- Admin: /api/orders/{id}/status, /api/admin/stats
- Subscriptions: /api/subscription-plans, /api/subscribe
- Recommendations: /api/recommendations
"""
    Path("/app/memory").mkdir(exist_ok=True)
    Path("/app/memory/test_credentials.md").write_text(credentials_content)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)