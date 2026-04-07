import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Search, Info } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { useCart } from '../contexts/CartContext';
import { toast } from 'sonner';
import { FoodDetailModal } from '../components/FoodDetailModal';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Menu = () => {
  const [searchParams] = useSearchParams();
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const { addToCart } = useCart();

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchMenuItems();
  }, [selectedCategory, searchQuery, searchParams]);

  const fetchCategories = async () => {
    try {
      const { data } = await axios.get(`${API}/categories`);
      setCategories(data.categories);
    } catch (error) {
      toast.error('Failed to load categories');
    }
  };

  const fetchMenuItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.append('category', selectedCategory);
      if (searchQuery) params.append('search', searchQuery);
      const foodCourtId = searchParams.get('food_court_id');
      if (foodCourtId) params.append('food_court_id', foodCourtId);

      const { data } = await axios.get(`${API}/menu-items?${params.toString()}`);
      setMenuItems(data);
    } catch (error) {
      toast.error('Failed to load menu items');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (item) => {
    addToCart(item);
    toast.success(`${item.name} added to cart!`);
  };

  return (
    <div className="min-h-screen py-12 px-6">
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter text-[#2A2421] mb-4">
            Menu
          </h1>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A817C]" />
              <Input
                type="text"
                placeholder="Search for food..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 rounded-full border-[#EBE4DD] focus:border-[#E25933]"
                data-testid="search-input"
              />
            </div>
          </div>
        </motion.div>

        <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
          <Button
            onClick={() => setSelectedCategory('')}
            className={`rounded-full px-6 font-semibold whitespace-nowrap ${
              selectedCategory === ''
                ? 'bg-[#E25933] text-white hover:bg-[#C94825]'
                : 'bg-[#FDECE8] text-[#E25933] hover:bg-[#F3A240] hover:text-white'
            }`}
            data-testid="category-all"
          >
            All
          </Button>
          {categories.map((category) => (
            <Button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-6 font-semibold whitespace-nowrap ${
                selectedCategory === category
                  ? 'bg-[#E25933] text-white hover:bg-[#C94825]'
                  : 'bg-[#FDECE8] text-[#E25933] hover:bg-[#F3A240] hover:text-white'
              }`}
              data-testid={`category-${category.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {category}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#E25933] border-t-transparent"></div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {menuItems.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-3xl border border-[#EBE4DD] overflow-hidden hover:-translate-y-1 hover:shadow-xl transition-all duration-200 group cursor-pointer"
                data-testid={`menu-item-${item.id}`}
                onClick={() => setSelectedItem(item)}
              >
                <div className="aspect-square overflow-hidden relative">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                  {item.veg && (
                    <div className="absolute top-3 left-3 w-6 h-6 border-2 border-green-600 flex items-center justify-center bg-white rounded-sm">
                      <div className="w-3 h-3 rounded-full bg-green-600"></div>
                    </div>
                  )}
                  <div className="absolute top-3 right-3 w-10 h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center backdrop-blur-sm transition-all">
                    <Info className="w-5 h-5 text-[#E25933]" />
                  </div>
                  {item.health_score && (
                    <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/70 text-white text-xs font-bold rounded-full backdrop-blur-sm">
                      {item.health_score}/100
                    </div>
                  )}
                  {item.prep_time && (
                    <div className="absolute bottom-3 right-3 px-3 py-1 bg-black/70 text-white text-xs font-semibold rounded-full backdrop-blur-sm">
                      {item.prep_time}
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-bold text-[#2A2421] mb-1">{item.name}</h3>
                  <p className="text-xs text-[#8A817C] mb-2">{item.food_court_name}</p>
                  <p className="text-sm text-[#5C534D] mb-4 line-clamp-2">{item.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-black text-[#E25933]">₹{item.price}</span>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToCart(item);
                      }}
                      disabled={!item.is_available}
                      className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-6 font-bold"
                      data-testid={`add-to-cart-${item.id}`}
                    >
                      {item.is_available ? 'Add' : 'Unavailable'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {!loading && menuItems.length === 0 && (
          <div className="text-center py-12">
            <p className="text-lg text-[#8A817C]">No items found</p>
          </div>
        )}
      </div>

      <FoodDetailModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
};

  return (
    <div className="min-h-screen py-12 px-6">
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter text-[#2A2421] mb-4">
            Menu
          </h1>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A817C]" />
              <Input
                type="text"
                placeholder="Search for food..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 rounded-full border-[#EBE4DD] focus:border-[#E25933]"
                data-testid="search-input"
              />
            </div>
          </div>
        </motion.div>

        <div className="flex gap-3 mb-8 overflow-x-auto pb-2">
          <Button
            onClick={() => setSelectedCategory('')}
            className={`rounded-full px-6 font-semibold whitespace-nowrap ${
              selectedCategory === ''
                ? 'bg-[#E25933] text-white hover:bg-[#C94825]'
                : 'bg-[#FDECE8] text-[#E25933] hover:bg-[#F3A240] hover:text-white'
            }`}
            data-testid="category-all"
          >
            All
          </Button>
          {categories.map((category) => (
            <Button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-6 font-semibold whitespace-nowrap ${
                selectedCategory === category
                  ? 'bg-[#E25933] text-white hover:bg-[#C94825]'
                  : 'bg-[#FDECE8] text-[#E25933] hover:bg-[#F3A240] hover:text-white'
              }`}
              data-testid={`category-${category.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {category}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#E25933] border-t-transparent"></div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {menuItems.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-3xl border border-[#EBE4DD] overflow-hidden hover:-translate-y-1 hover:shadow-xl transition-all duration-200 group"
                data-testid={`menu-item-${item.id}`}
              >
                <div className="aspect-square overflow-hidden relative">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                  {item.veg && (
                    <div className="absolute top-3 left-3 w-6 h-6 border-2 border-green-600 flex items-center justify-center bg-white rounded-sm">
                      <div className="w-3 h-3 rounded-full bg-green-600"></div>
                    </div>
                  )}
                  {item.prep_video && (
                    <button
                      onClick={() => handleWatchPreparation(item)}
                      className="absolute top-3 right-3 w-10 h-10 bg-white/90 hover:bg-white rounded-full flex items-center justify-center backdrop-blur-sm transition-all group/play"
                      data-testid={`watch-prep-${item.id}`}
                    >
                      <Play className="w-5 h-5 text-[#E25933] group-hover/play:scale-110 transition-transform" />
                    </button>
                  )}
                  {item.prep_time && (
                    <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/70 text-white text-xs font-semibold rounded-full backdrop-blur-sm">
                      {item.prep_time}
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-bold text-[#2A2421] mb-1">{item.name}</h3>
                  <p className="text-xs text-[#8A817C] mb-2">{item.food_court_name}</p>
                  <p className="text-sm text-[#5C534D] mb-4 line-clamp-2">{item.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-black text-[#E25933]">₹{item.price}</span>
                    <Button
                      onClick={() => handleAddToCart(item)}
                      disabled={!item.is_available}
                      className="bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-6 font-bold"
                      data-testid={`add-to-cart-${item.id}`}
                    >
                      {item.is_available ? 'Add' : 'Unavailable'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {!loading && menuItems.length === 0 && (
          <div className="text-center py-12">
            <p className="text-lg text-[#8A817C]">No items found</p>
          </div>
        )}
      </div>

      {/* Video Modal */}
      <Dialog open={!!videoItem} onOpenChange={() => setVideoItem(null)}>
        <DialogContent className="max-w-4xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#2A2421]">
              How {videoItem?.name} is prepared
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4">
            {videoItem?.prep_video && (
              <div className="aspect-video">
                <iframe
                  width="100%"
                  height="100%"
                  src={videoItem.prep_video}
                  title={`${videoItem.name} preparation`}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="rounded-2xl"
                ></iframe>
              </div>
            )}
            <div className="mt-6 flex justify-between items-center">
              <div>
                <h4 className="font-bold text-[#2A2421]">{videoItem?.name}</h4>
                <p className="text-sm text-[#8A817C]">{videoItem?.food_court_name}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-[#E25933]">₹{videoItem?.price}</p>
                <Button
                  onClick={() => {
                    if (videoItem) handleAddToCart(videoItem);
                    setVideoItem(null);
                  }}
                  className="mt-2 bg-[#E25933] hover:bg-[#C94825] text-white rounded-full px-6 font-bold"
                >
                  Add to Cart
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
