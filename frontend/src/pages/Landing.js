import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';
import { Zap, Clock, Award } from 'lucide-react';

export const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden py-20 px-6">
        <div className="container mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tighter leading-none text-[#2A2421] mb-6">
                Craving something?<br />
                <span className="text-[#E25933]">Let LazyEats</span><br />
                bring it to you
              </h1>
              <p className="text-lg text-[#5C534D] mb-8 leading-relaxed">
                Your favorite LPU campus food, delivered fast to your block. Browse food courts, order with voice commands, and track your order in real-time.
              </p>
              <div className="flex gap-4">
                <Button
                  onClick={() => navigate('/food-courts')}
                  className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-8 py-6 text-lg font-bold"
                  data-testid="explore-food-courts-button"
                >
                  Explore Food Courts
                </Button>
                <Button
                  onClick={() => navigate('/menu')}
                  className="bg-[#FDECE8] hover:bg-[#F3A240] text-[#E25933] hover:text-white rounded-full px-8 py-6 text-lg font-bold"
                  data-testid="view-menu-button"
                >
                  View Menu
                </Button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative"
            >
              <img
                src="https://static.prod-images.emergentagent.com/jobs/48283dd2-78bf-472d-bfdb-2aacf06157f5/images/b2f99f24cef324fd844abe47e818bd0512e316bc00bbffe3bdb29a1e17791573.png"
                alt="Food Court"
                className="rounded-3xl shadow-2xl w-full"
              />
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-20 px-6 bg-white">
        <div className="container mx-auto">
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Zap, title: 'Fast Delivery', desc: 'Get your food delivered within minutes' },
              { icon: Clock, title: 'Real-time Tracking', desc: 'Track your order from kitchen to doorstep' },
              { icon: Award, title: 'Premium Quality', desc: 'Only the best food from trusted vendors' }
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="p-8 bg-[#FDFBF7] rounded-3xl border border-[#EBE4DD] hover:-translate-y-1 transition-transform duration-200"
              >
                <feature.icon className="w-12 h-12 text-[#E25933] mb-4" />
                <h3 className="text-xl font-bold text-[#2A2421] mb-2">{feature.title}</h3>
                <p className="text-[#5C534D]">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-6">
        <div className="container mx-auto text-center">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="max-w-2xl mx-auto"
          >
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2A2421] mb-6">
              Ready to order?
            </h2>
            <p className="text-lg text-[#5C534D] mb-8">
              Join thousands of students enjoying delicious food delivered right to their rooms
            </p>
            <Button
              onClick={() => navigate('/food-courts')}
              className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-12 py-6 text-lg font-bold"
              data-testid="get-started-button"
            >
              Get Started
            </Button>
          </motion.div>
        </div>
      </section>
    </div>
  );
};