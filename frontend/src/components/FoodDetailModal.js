import React from 'react';
import { X, Play, Heart, Share2, Leaf, Award } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from './ui/button';
import { Badge } from './ui/badge';

export const FoodDetailModal = ({ item, isOpen, onClose, onAddToCart }) => {
  if (!item) return null;

  const getHealthColor = (score) => {
    if (score >= 75) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    if (score >= 45) return 'text-orange-600 bg-orange-100';
    return 'text-red-600 bg-red-100';
  };

  const getHealthLabel = (score) => {
    if (score >= 75) return 'Very Healthy';
    if (score >= 60) return 'Healthy';
    if (score >= 45) return 'Moderate';
    return 'Indulgent';
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-4xl w-full my-8 overflow-hidden shadow-2xl"
          >
            {/* Header with Image */}
            <div className="relative h-80 overflow-hidden">
              <img
                src={item.image}
                alt={item.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
              
              {/* Close Button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 w-10 h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5 text-[#2A2421]" />
              </button>

              {/* Veg/Non-Veg Indicator */}
              {item.veg && (
                <div className="absolute top-4 left-4 w-8 h-8 border-2 border-green-600 flex items-center justify-center bg-white rounded-sm">
                  <div className="w-4 h-4 rounded-full bg-green-600"></div>
                </div>
              )}

              {/* Video Button */}
              {item.prep_video && (
                <div className="absolute bottom-4 right-4">
                  <a
                    href={item.prep_video.replace('/embed/', '/watch?v=')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white rounded-full transition-colors"
                  >
                    <Play className="w-5 h-5 text-[#E25933]" />
                    <span className="font-semibold text-[#2A2421]">Watch Preparation</span>
                  </a>
                </div>
              )}

              {/* Title Overlay */}
              <div className="absolute bottom-4 left-4 right-20">
                <h2 className="text-3xl font-black text-white mb-1">{item.name}</h2>
                <p className="text-white/90 text-sm">{item.food_court_name}</p>
              </div>
            </div>

            {/* Content */}
            <div className="p-8">
              {/* Price and Actions */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <span className="text-4xl font-black text-[#E25933]">₹{item.price}</span>
                  {item.prep_time && (
                    <span className="ml-4 text-sm text-[#8A817C]">⏱ {item.prep_time}</span>
                  )}
                </div>
                <div className="flex gap-3">
                  <Button
                    onClick={() => onAddToCart(item)}
                    className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-8 py-6 font-bold text-lg"
                  >
                    Add to Cart
                  </Button>
                </div>
              </div>

              {/* Health Score */}
              {item.health_score && (
                <div className="mb-6 p-4 bg-gradient-to-r from-[#F4F0EA] to-[#FDECE8] rounded-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-[#2A2421] flex items-center gap-2">
                      <Award className="w-5 h-5 text-[#E25933]" />
                      Health Score
                    </span>
                    <span className={`px-3 py-1 rounded-full font-bold text-sm ${getHealthColor(item.health_score)}`}>
                      {item.health_score}/100 - {getHealthLabel(item.health_score)}
                    </span>
                  </div>
                  <div className="w-full bg-white/50 rounded-full h-3 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${item.health_score}%` }}
                      transition={{ duration: 1, delay: 0.2 }}
                      className={`h-full ${item.health_score >= 75 ? 'bg-green-500' : item.health_score >= 60 ? 'bg-yellow-500' : item.health_score >= 45 ? 'bg-orange-500' : 'bg-red-500'}`}
                    ></motion.div>
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="mb-6">
                <h3 className="text-lg font-bold text-[#2A2421] mb-2">Description</h3>
                <p className="text-[#5C534D] leading-relaxed">{item.description}</p>
              </div>

              {/* Nutritional Information */}
              {item.calories && (
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-[#2A2421] mb-3">Nutrition Facts</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-[#F4F0EA] p-4 rounded-xl text-center">
                      <div className="text-2xl font-black text-[#E25933]">{item.calories}</div>
                      <div className="text-xs text-[#8A817C] mt-1">Calories</div>
                    </div>
                    <div className="bg-[#F4F0EA] p-4 rounded-xl text-center">
                      <div className="text-2xl font-black text-[#4A788C]">{item.protein}</div>
                      <div className="text-xs text-[#8A817C] mt-1">Protein</div>
                    </div>
                    <div className="bg-[#F4F0EA] p-4 rounded-xl text-center">
                      <div className="text-2xl font-black text-[#F3A240]">{item.carbs}</div>
                      <div className="text-xs text-[#8A817C] mt-1">Carbs</div>
                    </div>
                    <div className="bg-[#F4F0EA] p-4 rounded-xl text-center">
                      <div className="text-2xl font-black text-[#607F5C]">{item.fat}</div>
                      <div className="text-xs text-[#8A817C] mt-1">Fat</div>
                    </div>
                    <div className="bg-[#F4F0EA] p-4 rounded-xl text-center">
                      <div className="text-2xl font-black text-[#8B4513]">{item.fiber}</div>
                      <div className="text-xs text-[#8A817C] mt-1">Fiber</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Ingredients */}
              {item.ingredients && item.ingredients.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-[#2A2421] mb-3">Ingredients</h3>
                  <div className="flex flex-wrap gap-2">
                    {item.ingredients.map((ingredient, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-[#FDECE8] text-[#E25933] rounded-full text-sm font-medium"
                      >
                        {ingredient}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Health Tags */}
              {item.health_tags && item.health_tags.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-[#2A2421] mb-3">Health Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {item.health_tags.map((tag, index) => (
                      <Badge
                        key={index}
                        className="bg-[#EAF0EA] text-[#607F5C] hover:bg-[#607F5C] hover:text-white px-3 py-1"
                      >
                        <Leaf className="w-3 h-3 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Nutritional Benefits */}
              {item.nutritional_benefits && (
                <div className="mb-6 p-4 bg-[#EAF0EA] rounded-2xl">
                  <h3 className="text-lg font-bold text-[#607F5C] mb-2 flex items-center gap-2">
                    <Leaf className="w-5 h-5" />
                    Nutritional Benefits
                  </h3>
                  <p className="text-[#5C534D]">{item.nutritional_benefits}</p>
                </div>
              )}

              {/* Allergens Warning */}
              {item.allergens && item.allergens.length > 0 && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl">
                  <h3 className="text-lg font-bold text-red-600 mb-2">⚠️ Allergen Information</h3>
                  <p className="text-red-800">Contains: {item.allergens.join(', ')}</p>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
