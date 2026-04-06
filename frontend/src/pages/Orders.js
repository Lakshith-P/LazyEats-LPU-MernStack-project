import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Package } from 'lucide-react';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const statusColors = {
  pending: 'bg-[#EAB308]',
  preparing: 'bg-[#4A788C]',
  ready: 'bg-[#607F5C]',
  delivered: 'bg-[#607F5C]',
  cancelled: 'bg-red-500'
};

export const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const { data } = await axios.get(`${API}/orders`, { withCredentials: true });
      setOrders(data);
    } catch (error) {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#E25933] border-t-transparent"></div>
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
            My Orders
          </h1>

          {orders.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-[#8A817C] mx-auto mb-4" />
              <p className="text-lg text-[#8A817C] mb-6">No orders yet</p>
              <Button
                onClick={() => navigate('/menu')}
                className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-8 py-4 font-bold"
              >
                Start Ordering
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {orders.map((order, index) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  onClick={() => navigate(`/orders/${order.id}`)}
                  className="bg-white p-6 rounded-3xl border border-[#EBE4DD] cursor-pointer hover:-translate-y-1 transition-transform duration-200"
                  data-testid={`order-${order.id}`}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-bold text-[#2A2421] text-lg">Order #{order.id.slice(-8)}</h3>
                      <p className="text-sm text-[#8A817C] mt-1">
                        {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>
                    <span className={`px-4 py-2 rounded-full text-white text-sm font-semibold ${statusColors[order.status]}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </div>

                  <div className="space-y-2 mb-4">
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="text-[#5C534D]">
                          {item.quantity}x {item.menu_item_name}
                        </span>
                        <span className="text-[#2A2421] font-semibold">₹{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between items-center pt-4 border-t border-[#EBE4DD]">
                    <span className="font-bold text-[#2A2421]">Total</span>
                    <span className="text-xl font-black text-[#E25933]">₹{order.total_amount.toFixed(2)}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};