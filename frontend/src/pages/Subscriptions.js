import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Subscriptions = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const { data } = await axios.get(`${API}/subscription-plans`);
      setPlans(data);
    } catch (error) {
      toast.error('Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (planId) => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      await axios.post(`${API}/subscribe`, { plan_id: planId }, { withCredentials: true });
      toast.success('Subscribed successfully!');
    } catch (error) {
      toast.error('Failed to subscribe');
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
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter text-[#2A2421] mb-4">
            Subscription Plans
          </h1>
          <p className="text-lg text-[#5C534D]">
            Save more with our exclusive subscription plans
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white rounded-3xl border-2 border-[#EBE4DD] overflow-hidden hover:-translate-y-2 transition-transform duration-200"
              data-testid={`subscription-plan-${plan.id}`}
            >
              <div className="p-8">
                <h3 className="text-2xl font-bold text-[#2A2421] mb-2">{plan.name}</h3>
                <div className="mb-6">
                  <span className="text-4xl font-black text-[#E25933]">₹{plan.price}</span>
                  <span className="text-[#8A817C] ml-2">/ {plan.duration_days} days</span>
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.benefits.map((benefit, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-[#EAF0EA] flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="w-3 h-3 text-[#607F5C]" />
                      </div>
                      <span className="text-[#5C534D]">{benefit}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => handleSubscribe(plan.id)}
                  className="w-full bg-[#E25933] hover:bg-[#C94825] text-white rounded-full py-6 font-bold text-lg"
                  data-testid={`subscribe-button-${plan.id}`}
                >
                  Subscribe Now
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};