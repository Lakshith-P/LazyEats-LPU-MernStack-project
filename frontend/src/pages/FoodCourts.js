import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { MapPin, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const FoodCourts = () => {
  const [foodCourts, setFoodCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchFoodCourts();
  }, []);

  const fetchFoodCourts = async () => {
    try {
      const { data } = await axios.get(`${API}/food-courts`);
      setFoodCourts(data);
    } catch (error) {
      toast.error('Failed to load food courts');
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
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter text-[#2A2421] mb-4">
            Food Courts
          </h1>
          <p className="text-lg text-[#5C534D]">
            Browse our food courts and discover delicious meals
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {foodCourts.map((court, index) => (
            <motion.div
              key={court.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => navigate(`/menu?food_court_id=${court.id}`)}
              className="bg-white rounded-3xl border border-[#EBE4DD] overflow-hidden cursor-pointer hover:-translate-y-1 transition-transform duration-200"
              data-testid={`food-court-${court.id}`}
            >
              <div className="aspect-video overflow-hidden">
                <img
                  src={court.image}
                  alt={court.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <h3 className="text-2xl font-bold text-[#2A2421] mb-2">{court.name}</h3>
                <p className="text-[#5C534D] mb-4">{court.description}</p>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1 text-[#607F5C]">
                    <Clock className="w-4 h-4" />
                    <span>{court.is_open ? 'Open Now' : 'Closed'}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};