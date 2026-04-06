import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Users, Package, DollarSign, Clock } from 'lucide-react';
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

export const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    await Promise.all([fetchStats(), fetchOrders()]);
    setLoading(false);
  };

  const fetchStats = async () => {
    try {
      const { data } = await axios.get(`${API}/admin/stats`, { withCredentials: true });
      setStats(data);
    } catch (error) {
      toast.error('Failed to load stats');
    }
  };

  const fetchOrders = async () => {
    try {
      const { data } = await axios.get(`${API}/orders`, { withCredentials: true });
      setOrders(data);
    } catch (error) {
      console.error('Failed to load orders');
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await axios.patch(`${API}/orders/${orderId}/status?status=${status}`, {}, { withCredentials: true });
      toast.success('Order status updated');
      fetchOrders();
      fetchStats();
    } catch (error) {
      toast.error('Failed to update order status');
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
    <div className="min-h-screen py-12 px-6" data-testid="admin-dashboard">
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-4xl font-black tracking-tighter text-[#2A2421] mb-8">
            Admin Dashboard
          </h1>

          <div className="grid md:grid-cols-4 gap-6 mb-12">
            {[
              { label: 'Total Orders', value: stats?.total_orders || 0, icon: Package, color: 'bg-[#FDECE8]' },
              { label: 'Total Users', value: stats?.total_users || 0, icon: Users, color: 'bg-[#EAF0EA]' },
              { label: 'Total Revenue', value: `₹${stats?.total_revenue?.toFixed(2) || 0}`, icon: DollarSign, color: 'bg-[#FFF4E6]' },
              { label: 'Pending Orders', value: stats?.pending_orders || 0, icon: Clock, color: 'bg-[#F0F9FF]' }
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className={`${stat.color} p-6 rounded-3xl`}
                data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <stat.icon className="w-8 h-8 text-[#E25933] mb-3" />
                <p className="text-3xl font-black text-[#2A2421] mb-1">{stat.value}</p>
                <p className="text-sm font-semibold text-[#5C534D]">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          <div className="bg-white rounded-3xl border border-[#EBE4DD] overflow-hidden">
            <div className="p-6 border-b border-[#EBE4DD]">
              <h2 className="text-2xl font-bold text-[#2A2421]">Recent Orders</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#F4F0EA]">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Order ID
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Customer
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Items
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-[#2A2421] uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE4DD]">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FDFBF7]" data-testid={`admin-order-${order.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-[#5C534D]">
                        #{order.id.slice(-8)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#2A2421]">
                        {order.user_name}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#5C534D]">
                        {order.items.length} items
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-[#E25933]">
                        ₹{order.total_amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 rounded-full text-white text-xs font-semibold ${statusColors[order.status]}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <select
                          value={order.status}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                          className="rounded-lg border-[#EBE4DD] text-sm py-1 px-2"
                          data-testid={`status-select-${order.id}`}
                        >
                          <option value="pending">Pending</option>
                          <option value="preparing">Preparing</option>
                          <option value="ready">Ready</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};