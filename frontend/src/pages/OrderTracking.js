import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import { ChefHat, ShoppingBag, Bike, CheckCircle } from 'lucide-react';
import { Progress } from '../components/ui/progress';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const statusSteps = {
  pending: { step: 0, label: 'Order Received', icon: CheckCircle },
  preparing: { step: 1, label: 'Preparing', icon: ChefHat },
  ready: { step: 2, label: 'Ready for Pickup', icon: ShoppingBag },
  delivered: { step: 3, label: 'Delivered', icon: Bike }
};

export const OrderTracking = () => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrder();
    const interval = setInterval(fetchOrder, 5000);
    return () => clearInterval(interval);
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const { data } = await axios.get(`${API}/orders/${orderId}`, { withCredentials: true });
      setOrder(data);
    } catch (error) {
      toast.error('Failed to load order details');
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

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-lg text-[#8A817C]">Order not found</p>
      </div>
    );
  }

  const currentStep = statusSteps[order.status]?.step || 0;
  const progress = (currentStep / 3) * 100;

  return (
    <div className="min-h-screen py-12 px-6">
      <div className="container mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-4xl font-black tracking-tighter text-[#2A2421] mb-2">
            Order Tracking
          </h1>
          <p className="text-[#5C534D] mb-8">Order #{order.id.slice(-8)}</p>

          <div className="bg-white p-8 rounded-3xl border border-[#EBE4DD] mb-8">
            <div className="flex justify-center mb-12">
              <img
                src="https://static.prod-images.emergentagent.com/jobs/48283dd2-78bf-472d-bfdb-2aacf06157f5/images/2d7b40267cfc1b0c9518b7a6be08eb8c57ac19ada7bb1f7d3bd6d13bff584e45.png"
                alt="Order Tracking"
                className="w-48 h-48 object-contain"
              />
            </div>

            <div className="space-y-8">
              <div>
                <div className="flex justify-between mb-2">
                  {Object.entries(statusSteps).map(([key, { label }], i) => (
                    <span
                      key={key}
                      className={`text-sm font-semibold ${
                        i <= currentStep ? 'text-[#E25933]' : 'text-[#8A817C]'
                      }`}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                <Progress value={progress} className="h-3" data-testid="order-progress" />
              </div>

              <div className="grid grid-cols-4 gap-4">
                {Object.entries(statusSteps).map(([key, { label, icon: Icon }], i) => (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    className={`flex flex-col items-center p-4 rounded-2xl ${
                      i <= currentStep ? 'bg-[#FDECE8]' : 'bg-[#F4F0EA]'
                    }`}
                    data-testid={`status-${key}`}
                  >
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 ${
                        i <= currentStep ? 'bg-[#E25933]' : 'bg-[#EBE4DD]'
                      }`}
                    >
                      <Icon className={`w-6 h-6 ${i <= currentStep ? 'text-white' : 'text-[#8A817C]'}`} />
                    </div>
                    <p className={`text-xs text-center font-semibold ${
                      i <= currentStep ? 'text-[#E25933]' : 'text-[#8A817C]'
                    }`}>
                      {label}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-[#EBE4DD]">
            <h2 className="text-2xl font-bold text-[#2A2421] mb-6">Order Details</h2>
            <div className="space-y-4 mb-6">
              {order.items.map((item, i) => (
                <div key={i} className="flex justify-between" data-testid={`order-item-${i}`}>
                  <span className="text-[#5C534D]">
                    {item.quantity}x {item.menu_item_name}
                  </span>
                  <span className="font-semibold text-[#2A2421]">₹{(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#EBE4DD] pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="font-bold text-[#2A2421]">Total</span>
                <span className="text-2xl font-black text-[#E25933]" data-testid="order-total">₹{order.total_amount.toFixed(2)}</span>
              </div>
              <div className="bg-[#F4F0EA] p-4 rounded-2xl">
                <p className="text-sm font-semibold text-[#2A2421] mb-1">Delivery Address</p>
                <p className="text-sm text-[#5C534D]">{order.delivery_address}</p>
                {order.special_instructions && (
                  <>
                    <p className="text-sm font-semibold text-[#2A2421] mt-3 mb-1">Special Instructions</p>
                    <p className="text-sm text-[#5C534D]">{order.special_instructions}</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};