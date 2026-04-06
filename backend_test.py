import requests
import sys
import json
from datetime import datetime

class LazyEatsAPITester:
    def __init__(self, base_url="https://order-track-pro-16.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.session = requests.Session()
        self.admin_token = None
        self.user_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers)
            elif method == 'PATCH':
                response = self.session.patch(url, json=data, headers=test_headers)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            if not success:
                details += f", Expected: {expected_status}"
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:100]}"

            self.log_test(name, success, details)
            return success, response.json() if success and response.content else {}

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@lazyeats.com", "password": "admin123"}
        )
        if success and 'id' in response:
            # Store admin info for later use
            self.admin_user_id = response['id']
            return True
        return False

    def test_user_registration(self):
        """Test user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        test_email = f"test_user_{timestamp}@test.com"
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "name": f"Test User {timestamp}"
            }
        )
        if success and 'id' in response:
            self.test_user_id = response['id']
            self.test_user_email = test_email
            return True
        return False

    def test_user_login(self):
        """Test user login with registered user"""
        if not hasattr(self, 'test_user_email'):
            self.log_test("User Login", False, "No test user registered")
            return False
            
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={"email": self.test_user_email, "password": "TestPass123!"}
        )
        return success

    def test_auth_me(self):
        """Test getting current user info"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success

    def test_logout(self):
        """Test logout"""
        success, response = self.run_test(
            "Logout",
            "POST",
            "auth/logout",
            200
        )
        return success

    def test_food_courts(self):
        """Test getting food courts"""
        success, response = self.run_test(
            "Get Food Courts",
            "GET",
            "food-courts",
            200
        )
        if success and isinstance(response, list) and len(response) > 0:
            self.sample_food_court_id = response[0]['id']
            return True
        return False

    def test_menu_items(self):
        """Test getting menu items"""
        success, response = self.run_test(
            "Get Menu Items",
            "GET",
            "menu-items",
            200
        )
        if success and isinstance(response, list) and len(response) > 0:
            self.sample_menu_item = response[0]
            return True
        return False

    def test_menu_items_with_filters(self):
        """Test menu items with filters"""
        if hasattr(self, 'sample_food_court_id'):
            success, response = self.run_test(
                "Get Menu Items by Food Court",
                "GET",
                f"menu-items?food_court_id={self.sample_food_court_id}",
                200
            )
        else:
            success = False
            
        # Test search filter
        success2, response2 = self.run_test(
            "Search Menu Items",
            "GET",
            "menu-items?search=pizza",
            200
        )
        
        return success and success2

    def test_categories(self):
        """Test getting categories"""
        success, response = self.run_test(
            "Get Categories",
            "GET",
            "categories",
            200
        )
        return success and 'categories' in response

    def test_create_order(self):
        """Test creating an order"""
        if not hasattr(self, 'sample_menu_item'):
            self.log_test("Create Order", False, "No sample menu item available")
            return False

        order_data = {
            "items": [{
                "menu_item_id": self.sample_menu_item['id'],
                "menu_item_name": self.sample_menu_item['name'],
                "quantity": 2,
                "price": self.sample_menu_item['price']
            }],
            "delivery_address": "Test Address, Room 123",
            "special_instructions": "Test order"
        }
        
        success, response = self.run_test(
            "Create Order",
            "POST",
            "orders",
            200,
            data=order_data
        )
        
        if success and 'id' in response:
            self.test_order_id = response['id']
            return True
        return False

    def test_get_orders(self):
        """Test getting orders"""
        success, response = self.run_test(
            "Get Orders",
            "GET",
            "orders",
            200
        )
        return success and isinstance(response, list)

    def test_get_single_order(self):
        """Test getting a single order"""
        if not hasattr(self, 'test_order_id'):
            self.log_test("Get Single Order", False, "No test order created")
            return False
            
        success, response = self.run_test(
            "Get Single Order",
            "GET",
            f"orders/{self.test_order_id}",
            200
        )
        return success

    def test_recommendations(self):
        """Test getting recommendations"""
        success, response = self.run_test(
            "Get Recommendations",
            "GET",
            "recommendations",
            200
        )
        return success and isinstance(response, list)

    def test_subscription_plans(self):
        """Test getting subscription plans"""
        success, response = self.run_test(
            "Get Subscription Plans",
            "GET",
            "subscription-plans",
            200
        )
        if success and isinstance(response, list) and len(response) > 0:
            self.sample_plan_id = response[0]['id']
            return True
        return False

    def test_subscribe(self):
        """Test subscribing to a plan"""
        if not hasattr(self, 'sample_plan_id'):
            self.log_test("Subscribe to Plan", False, "No sample plan available")
            return False
            
        success, response = self.run_test(
            "Subscribe to Plan",
            "POST",
            "subscribe",
            200,
            data={"plan_id": self.sample_plan_id}
        )
        return success

    def test_admin_stats(self):
        """Test admin stats (requires admin login)"""
        # Create admin session and login
        admin_session = requests.Session()
        login_response = admin_session.post(
            f"{self.base_url}/auth/login",
            json={"email": "admin@lazyeats.com", "password": "admin123"},
            headers={'Content-Type': 'application/json'}
        )
        
        if login_response.status_code != 200:
            self.log_test("Get Admin Stats", False, "Admin login failed")
            return False
            
        # Test admin stats with session cookies
        stats_response = admin_session.get(f"{self.base_url}/admin/stats")
        success = stats_response.status_code == 200
        details = f"Status: {stats_response.status_code}"
        
        if success:
            try:
                response_data = stats_response.json()
                success = 'total_orders' in response_data
                if not success:
                    details += ", Missing total_orders field"
            except:
                success = False
                details += ", Invalid JSON response"
        else:
            try:
                error_data = stats_response.json()
                details += f", Response: {error_data}"
            except:
                details += f", Response: {stats_response.text[:200]}"
                
        self.log_test("Get Admin Stats", success, details)
        return success

    def test_update_order_status(self):
        """Test updating order status (admin only)"""
        if not hasattr(self, 'test_order_id'):
            self.log_test("Update Order Status", False, "No test order created")
            return False
            
        # Create admin session and login
        admin_session = requests.Session()
        login_response = admin_session.post(
            f"{self.base_url}/auth/login",
            json={"email": "admin@lazyeats.com", "password": "admin123"},
            headers={'Content-Type': 'application/json'}
        )
        
        if login_response.status_code != 200:
            self.log_test("Update Order Status", False, "Admin login failed")
            return False
            
        # Test updating order status with session cookies
        status_response = admin_session.patch(
            f"{self.base_url}/orders/{self.test_order_id}/status?status=preparing",
            headers={'Content-Type': 'application/json'}
        )
        
        success = status_response.status_code == 200
        details = f"Status: {status_response.status_code}"
        
        if not success:
            try:
                error_data = status_response.json()
                details += f", Response: {error_data}"
            except:
                details += f", Response: {status_response.text[:200]}"
                
        self.log_test("Update Order Status", success, details)
        return success

    def test_invalid_credentials(self):
        """Test login with invalid credentials"""
        success, response = self.run_test(
            "Invalid Login",
            "POST",
            "auth/login",
            401,
            data={"email": "invalid@test.com", "password": "wrongpass"}
        )
        return success

def main():
    print("🚀 Starting LazyEats API Testing...")
    print("=" * 50)
    
    tester = LazyEatsAPITester()
    
    # Test authentication flow
    print("\n📝 Testing Authentication...")
    tester.test_invalid_credentials()
    tester.test_admin_login()
    tester.test_user_registration()
    tester.test_user_login()
    tester.test_auth_me()
    
    # Test food data endpoints
    print("\n🍕 Testing Food Data...")
    tester.test_food_courts()
    tester.test_menu_items()
    tester.test_menu_items_with_filters()
    tester.test_categories()
    
    # Test order flow
    print("\n📦 Testing Orders...")
    tester.test_create_order()
    tester.test_get_orders()
    tester.test_get_single_order()
    
    # Test recommendations and subscriptions
    print("\n💡 Testing Recommendations & Subscriptions...")
    tester.test_recommendations()
    tester.test_subscription_plans()
    tester.test_subscribe()
    
    # Test admin functionality
    print("\n👑 Testing Admin Features...")
    tester.test_admin_stats()
    tester.test_update_order_status()
    
    # Test logout
    print("\n🚪 Testing Logout...")
    tester.test_logout()
    
    # Print summary
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("❌ Some tests failed!")
        failed_tests = [t for t in tester.test_results if not t['success']]
        print("\nFailed tests:")
        for test in failed_tests:
            print(f"  - {test['test']}: {test['details']}")
        return 1

if __name__ == "__main__":
    sys.exit(main())