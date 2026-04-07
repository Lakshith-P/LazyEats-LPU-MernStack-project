import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { ShoppingCart, User, LogOut, LayoutDashboard, Mic, Coins } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './ui/sheet';
import { Button } from './ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Header = () => {
  const { user, logout } = useAuth();
  const { cart, removeFromCart, updateQuantity, total, addToCart } = useCart();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  const parseVoiceCommand = async (transcript) => {
    const lower = transcript.toLowerCase();
    
    // Extract food court name
    let foodCourt = null;
    const foodCourts = ['dominos', 'kfc', 'subway', 'oven express', 'kitchette', 'hangouts', 
                        'hungry pandas', 'amul', 'cafe coffee day', 'biryani house'];
    
    for (const court of foodCourts) {
      if (lower.includes(court)) {
        foodCourt = court;
        break;
      }
    }

    // Check for order intent
    const orderKeywords = ['order', 'get', 'want', 'need', 'buy'];
    const isOrderCommand = orderKeywords.some(keyword => lower.includes(keyword));

    if (isOrderCommand) {
      try {
        // Fetch all menu items
        const { data: allItems } = await axios.get(`${API}/menu-items`);
        
        // Find matching item
        let matchedItem = null;
        for (const item of allItems) {
          const itemName = item.name.toLowerCase();
          const itemWords = itemName.split(' ');
          
          // Check if transcript contains the item name or key words
          if (lower.includes(itemName) || itemWords.some(word => lower.includes(word))) {
            matchedItem = item;
            break;
          }
        }

        if (matchedItem) {
          // Add to cart
          addToCart(matchedItem);
          toast.success(`${matchedItem.name} added to cart!`);
          
          // Navigate to checkout if command includes "checkout" or "proceed"
          if (lower.includes('checkout') || lower.includes('proceed')) {
            setTimeout(() => navigate('/checkout'), 1000);
          } else {
            // Open cart to show added item
            setCartOpen(true);
          }
          return;
        }
      } catch (error) {
        console.error('Voice command error:', error);
      }
    }

    // Search command - navigate to menu with search
    if (foodCourt) {
      // Find food court by name
      try {
        const { data: courts } = await axios.get(`${API}/food-courts`);
        const matchedCourt = courts.find(c => c.name.toLowerCase().includes(foodCourt));
        
        if (matchedCourt) {
          navigate(`/menu?food_court_id=${matchedCourt.id}`);
          toast.success(`Showing menu from ${matchedCourt.name}`);
          return;
        }
      } catch (error) {
        console.error('Food court search error:', error);
      }
    }

    // Fallback to menu search
    const searchTerms = transcript.replace(/order|get|want|need|buy|me|a|an|the|from|in|at/gi, '').trim();
    if (searchTerms) {
      navigate(`/menu?search=${encodeURIComponent(searchTerms)}`);
      toast.success(`Searching for "${searchTerms}"`);
    }
  };

  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error('Voice search not supported in this browser');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;

    recognition.onstart = () => {
      setVoiceListening(true);
      setVoiceTranscript('Listening...');
    };

    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      setVoiceTranscript(transcript);
      
      // Parse and execute command
      await parseVoiceCommand(transcript);
    };

    recognition.onerror = () => {
      setVoiceListening(false);
      setVoiceTranscript('');
      toast.error('Voice recognition failed. Please try again.');
    };

    recognition.onend = () => {
      setTimeout(() => {
        setVoiceListening(false);
        setVoiceTranscript('');
      }, 1500);
    };

    recognition.start();
  };

  return (
    <>
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/90 border-b border-[#EBE4DD]/50 shadow-sm">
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
              {user && (
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#FFF4E6] to-[#FDECE8]"
                  data-testid="credits-display"
                >
                  <Coins className="h-5 w-5 text-[#E25933]" />
                  <span className="font-bold text-[#E25933]">{user.credits || 0}</span>
                  <span className="text-xs text-[#8A817C]">credits</span>
                </motion.div>
              )}

              <Button
                onClick={handleVoiceSearch}
                variant="ghost"
                size="icon"
                className="rounded-full hover:bg-[#FDECE8] relative"
                data-testid="voice-search-button"
              >
                <Mic className={`h-5 w-5 ${voiceListening ? 'text-red-500 animate-pulse' : 'text-[#E25933]'}`} />
              </Button>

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
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1 -right-1 bg-[#E25933] text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold"
                      >
                        {cart.length}
                      </motion.span>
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

      <AnimatePresence>
        {voiceListening && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-white p-12 rounded-3xl text-center max-w-md mx-4"
            >
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-to-br from-[#E25933] to-[#F3A240] flex items-center justify-center"
              >
                <Mic className="w-12 h-12 text-white" />
              </motion.div>
              <p className="text-xl font-bold text-[#2A2421] mb-2">Listening...</p>
              <p className="text-[#5C534D] mb-4">
                {voiceTranscript || 'Say something like "Order pizza from Dominos"'}
              </p>
              <p className="text-sm text-[#8A817C]">
                Try: "Order [food] from [restaurant]"
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
