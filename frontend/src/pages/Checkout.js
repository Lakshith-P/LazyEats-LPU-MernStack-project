import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Checkout = () => {
  const { cart, total, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [block, setBlock] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [loading, setLoading] = useState(false);

  const lpuBlocks = Array.from({ length: 60 }, (_, i) => `Block ${i + 1}`);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    if (!block || !roomNumber) {
      toast.error('Please select block and enter room number');
      return;
    }

    setLoading(true);

    try {
      const orderItems = cart.map(item => ({
        menu_item_id: item.id,
        menu_item_name: item.name,
        quantity: item.quantity,
        price: item.price
      }));

      const deliveryAddress = `${block}, Room ${roomNumber}, LPU Campus`;

      const { data } = await axios.post(
        `${API}/orders`,
        {
          items: orderItems,
          delivery_address: deliveryAddress,
          special_instructions: specialInstructions
        },
        { withCredentials: true }
      );

      clearCart();
      toast.success('Order placed successfully!');
      navigate(`/orders/${data.id}`);
    } catch (error) {
      toast.error('Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#2A2421] mb-4">Your cart is empty</h2>
          <Button
            onClick={() => navigate('/menu')}
            className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-8 py-4 font-bold"
          >
            Browse Menu
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 px-6">
      <div className="container mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-4xl font-black tracking-tighter text-[#2A2421] mb-8">
            Checkout
          </h1>

          <div className="grid lg:grid-cols-2 gap-8">
            <div>
              <div className="bg-white p-8 rounded-3xl border border-[#EBE4DD] mb-6">
                <h2 className="text-2xl font-bold text-[#2A2421] mb-6">Delivery Details</h2>
                <form onSubmit={handlePlaceOrder} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="block" className="text-[#2A2421] font-semibold">
                      LPU Block *
                    </Label>
                    <select
                      id="block"
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                      required
                      className="w-full rounded-xl border border-[#EBE4DD] px-4 py-3 focus:border-[#E25933] focus:outline-none"
                      data-testid="block-select"
                    >
                      <option value="">Select Block</option>
                      {lpuBlocks.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="room" className="text-[#2A2421] font-semibold">
                      Room Number *
                    </Label>
                    <Input
                      id="room"
                      type="text"
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      required
                      placeholder="Enter room number"
                      className="rounded-xl border-[#EBE4DD] focus:border-[#E25933]"
                      data-testid="room-number-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="instructions" className="text-[#2A2421] font-semibold">
                      Special Instructions (Optional)
                    </Label>
                    <Textarea
                      id="instructions"
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Any special requests?"
                      className="rounded-xl border-[#EBE4DD] focus:border-[#E25933]"
                      data-testid="special-instructions-input"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#E25933] hover:bg-[#C94825] text-white rounded-full py-6 font-bold text-lg"
                    data-testid="place-order-button"
                  >
                    {loading ? 'Placing Order...' : 'Place Order'}
                  </Button>
                </form>
              </div>
            </div>

            <div>
              <div className="bg-white p-8 rounded-3xl border border-[#EBE4DD]">
                <h2 className="text-2xl font-bold text-[#2A2421] mb-6">Order Summary</h2>
                <div className="space-y-4 mb-6">
                  {cart.map((item) => (
                    <div key={item.id} className="flex justify-between items-center" data-testid={`checkout-item-${item.id}`}>
                      <div>
                        <p className="font-semibold text-[#2A2421]">{item.name}</p>
                        <p className="text-sm text-[#8A817C]">Qty: {item.quantity}</p>
                      </div>
                      <p className="font-bold text-[#E25933]">₹{(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#EBE4DD] pt-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[#5C534D]">Subtotal</span>
                    <span className="font-semibold text-[#2A2421]">₹{total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[#5C534D]">Delivery Fee</span>
                    <span className="font-semibold text-[#607F5C]">Free</span>
                  </div>
                  <div className="flex justify-between items-center text-xl font-black mt-4">
                    <span className="text-[#2A2421]">Total</span>
                    <span className="text-[#E25933]" data-testid="checkout-total">₹{total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};