import React from 'react';
import './App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Header } from './components/Header';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { FoodCourts } from './pages/FoodCourts';
import { Menu } from './pages/Menu';
import { Checkout } from './pages/Checkout';
import { Orders } from './pages/Orders';
import { OrderTracking } from './pages/OrderTracking';
import { Subscriptions } from './pages/Subscriptions';
import { AdminDashboard } from './pages/AdminDashboard';
import { Toaster } from './components/ui/sonner';

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <div className="App">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/*" element={<MainLayout />} />
            </Routes>
            <Toaster position="top-right" />
          </div>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}

function MainLayout() {
  const [voiceSearchActive, setVoiceSearchActive] = React.useState(false);

  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Voice search not supported in this browser');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;

    recognition.onstart = () => {
      setVoiceSearchActive(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      window.location.href = `/menu?search=${encodeURIComponent(transcript)}`;
    };

    recognition.onerror = () => {
      setVoiceSearchActive(false);
    };

    recognition.onend = () => {
      setVoiceSearchActive(false);
    };

    recognition.start();
  };

  return (
    <>
      <Header onVoiceSearch={handleVoiceSearch} />
      {voiceSearchActive && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white p-12 rounded-3xl text-center">
            <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-[#E25933] flex items-center justify-center animate-pulse">
              <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M7 4a3 3 0 016 0v6a3 3 0 11-6 0V4z" />
                <path d="M5.5 9.643a.75.75 0 00-1.5 0V10c0 3.06 2.29 5.585 5.25 5.954V17.5h-1.5a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5h-1.5v-1.546A6.001 6.001 0 0016 10v-.357a.75.75 0 00-1.5 0V10a4.5 4.5 0 01-9 0v-.357z" />
              </svg>
            </div>
            <p className="text-xl font-bold text-[#2A2421]">Listening...</p>
            <p className="text-[#5C534D] mt-2">Say the name of the food you're looking for</p>
          </div>
        </div>
      )}
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/food-courts" element={<FoodCourts />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/subscriptions" element={<Subscriptions />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:orderId"
          element={
            <ProtectedRoute>
              <OrderTracking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;