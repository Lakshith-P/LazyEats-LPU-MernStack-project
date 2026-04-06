import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { ShoppingCart, User, LogOut, LayoutDashboard, Mic } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './ui/sheet';
import { Button } from './ui/button';
import { motion } from 'framer-motion';

export const Header = ({ onVoiceSearch }) => {
  const { user, logout } = useAuth();
  const { cart, removeFromCart, updateQuantity, total } = useCart();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/75 border-b border-[#EBE4DD]/50">
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="text-2xl font-black tracking-tighter text-[#E25933]"
            >
              LazyEats
            </motion.div>
          </Link>

          <nav className="hidden md:flex items-center space-x-6">
            <Link to="/food-courts" className="text-[#5C534D] hover:text-[#E25933] font-medium transition-colors">
              Food Courts
            </Link>
            <Link to="/menu" className="text-[#5C534D] hover:text-[#E25933] font-medium transition-colors">
              Menu
            </Link>
            {user && (
              <Link to="/orders" className="text-[#5C534D] hover:text-[#E25933] font-medium transition-colors">
                My Orders
              </Link>
            )}
            <Link to="/subscriptions" className="text-[#5C534D] hover:text-[#E25933] font-medium transition-colors">
              Subscriptions
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            {onVoiceSearch && (
              <Button
                onClick={onVoiceSearch}
                variant="ghost"
                size="icon"
                className="rounded-full hover:bg-[#FDECE8]"
                data-testid="voice-search-button"
              >
                <Mic className="h-5 w-5 text-[#E25933]" />
              </Button>
            )}

            <Sheet open={cartOpen} onOpenChange={setCartOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full relative hover:bg-[#FDECE8]"
                  data-testid="cart-button"
                >
                  <ShoppingCart className="h-5 w-5 text-[#E25933]" />
                  {cart.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#E25933] text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                      {cart.length}
                    </span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full sm:max-w-lg bg-white">
                <SheetHeader>
                  <SheetTitle className="text-2xl font-bold text-[#2A2421]">Your Cart</SheetTitle>
                </SheetHeader>
                <div className="mt-8 space-y-4">
                  {cart.length === 0 ? (
                    <p className="text-center text-[#8A817C] py-12">Your cart is empty</p>
                  ) : (
                    <>
                      <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                        {cart.map((item, index) => (
                          <motion.div
                            key={item.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="flex gap-4 p-4 bg-[#F4F0EA] rounded-2xl"
                            data-testid={`cart-item-${item.id}`}
                          >
                            <img src={item.image} alt={item.name} className="w-20 h-20 object-cover rounded-xl" />
                            <div className="flex-1">
                              <h4 className="font-bold text-[#2A2421]">{item.name}</h4>
                              <p className="text-sm text-[#8A817C]">{item.food_court_name}</p>
                              <p className="font-bold text-[#E25933] mt-1">₹{item.price}</p>
                            </div>
                            <div className="flex flex-col items-end justify-between">
                              <button
                                onClick={() => removeFromCart(item.id)}
                                className="text-[#8A817C] hover:text-[#E25933] text-sm"
                                data-testid={`remove-item-${item.id}`}
                              >
                                Remove
                              </button>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                  className="w-6 h-6 rounded-full bg-white flex items-center justify-center hover:bg-[#FDECE8]"
                                  data-testid={`decrease-${item.id}`}
                                >
                                  -
                                </button>
                                <span className="w-8 text-center font-semibold">{item.quantity}</span>
                                <button
                                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                  className="w-6 h-6 rounded-full bg-white flex items-center justify-center hover:bg-[#FDECE8]"
                                  data-testid={`increase-${item.id}`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                      <div className="border-t border-[#EBE4DD] pt-4 space-y-4">
                        <div className="flex justify-between items-center">
                          <span className="text-lg font-bold text-[#2A2421]">Total</span>
                          <span className="text-2xl font-black text-[#E25933]" data-testid="cart-total">₹{total.toFixed(2)}</span>
                        </div>
                        <Button
                          onClick={handleCheckout}
                          className="w-full bg-[#E25933] hover:bg-[#C94825] text-white rounded-full py-6 font-bold text-lg"
                          data-testid="checkout-button"
                        >
                          Proceed to Checkout
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>

            {user ? (
              <div className="flex items-center gap-2">
                {user.role === 'admin' && (
                  <Button
                    onClick={() => navigate('/admin')}
                    variant="ghost"
                    size="icon"
                    className="rounded-full hover:bg-[#FDECE8]"
                    data-testid="admin-dashboard-button"
                  >
                    <LayoutDashboard className="h-5 w-5 text-[#E25933]" />
                  </Button>
                )}
                <Button
                  onClick={logout}
                  variant="ghost"
                  size="icon"
                  className="rounded-full hover:bg-[#FDECE8]"
                  data-testid="logout-button"
                >
                  <LogOut className="h-5 w-5 text-[#E25933]" />
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => navigate('/login')}
                className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-6 font-semibold"
                data-testid="login-button"
              >
                Login
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};