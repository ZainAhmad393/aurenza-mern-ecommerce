import { useEffect, useState } from 'react';
import { FiDollarSign, FiShoppingBag, FiUsers, FiBox, FiAlertTriangle } from 'react-icons/fi';
import api from '../../api/axios';

const StatCard = ({ icon: Icon, label, value }) => (
  <div className="card-surface rounded-xl p-6 flex items-center gap-4">
    <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--bg-tertiary)' }}>
      <Icon size={20} style={{ color: 'var(--text-gold)' }} />
    </div>
    <div>
      <p className="text-2xl font-display">{value}</p>
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p>
    </div>
  </div>
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setStats(res.data)).catch((err) => setError(err.userMessage || err.response?.data?.message || 'Could not load dashboard data.')); 
  }, []);

  if (!stats && error) return <div role="alert" className="card-surface rounded-xl p-6"><p>{error}</p><button className="btn-outline mt-4" onClick={() => { setError(''); api.get('/admin/dashboard').then((res) => setStats(res.data)).catch((err) => setError(err.userMessage || 'Could not load dashboard data.')); }}>Retry</button></div>;
  if (!stats) return <p>Loading dashboard…</p>;

  return (
    <div>
      <h1 className="text-3xl font-display mb-8">Dashboard</h1>
      <div className="grid md:grid-cols-4 gap-5 mb-10">
        <StatCard icon={FiDollarSign} label="Total Revenue (Paid)" value={`Rs. ${stats.totalRevenue.toLocaleString()}`} />
        <StatCard icon={FiShoppingBag} label="Total Orders" value={stats.totalOrders} />
        <StatCard icon={FiUsers} label="Customers" value={stats.totalCustomers} />
        <StatCard icon={FiBox} label="Products" value={stats.totalProducts} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card-surface rounded-xl p-6">
          <p className="font-display mb-3">Pending Orders</p>
          <p className="text-3xl" style={{ color: 'var(--text-gold)' }}>{stats.pendingOrders}</p>
        </div>
        <div className="card-surface rounded-xl p-6">
          <p className="font-display mb-3 flex items-center gap-2"><FiAlertTriangle size={16} /> Low Stock Alerts</p>
          {stats.lowStockProducts.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>All stock levels healthy.</p>
          ) : (
            <ul className="text-sm space-y-1">
              {stats.lowStockProducts.map((p) => (
                <li key={p._id}>{p.name} — <span style={{ color: '#E05353' }}>{p.stock} left</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
