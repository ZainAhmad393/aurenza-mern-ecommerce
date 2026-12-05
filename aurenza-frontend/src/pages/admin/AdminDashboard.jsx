import { useEffect, useState } from 'react';
import api from '../../api/axios';

const StatCard = ({ label, value }) => (
  <div className="paper-box p-6">
    <p className="label-caps">{label}</p>
    <p className="text-3xl font-display mt-2">{value}</p>
  </div>
);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api
      .get('/admin/dashboard')
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.message || 'Could not load dashboard data.'));
  };

  useEffect(() => {
    load();
  }, []);

  if (!stats && error) {
    return (
      <div role="alert" className="catalogue-alert-error">
        <p>{error}</p>
        <button type="button" className="btn-outline mt-4" onClick={load}>
          Retry
        </button>
      </div>
    );
  }
  if (!stats) return <p className="text-sm ink-muted">Loading dashboard…</p>;

  return (
    <div>
      <h1 className="text-3xl font-display mb-8">Dashboard</h1>
      <div className="grid md:grid-cols-4 gap-5 mb-10">
        <StatCard label="Total Revenue (Paid)" value={`Rs. ${stats.totalRevenue.toLocaleString()}`} />
        <StatCard label="Total Orders" value={stats.totalOrders} />
        <StatCard label="Customers" value={stats.totalCustomers} />
        <StatCard label="Products" value={stats.totalProducts} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="paper-box p-6">
          <p className="label-caps mb-3">Pending Orders</p>
          <p className="text-3xl font-display ink-brass">{stats.pendingOrders}</p>
        </div>
        <div className="paper-box p-6">
          <p className="label-caps mb-3">Low Stock Alerts</p>
          {stats.lowStockProducts.length === 0 ? (
            <p className="text-sm ink-muted">All stock levels healthy.</p>
          ) : (
            <ul className="text-sm space-y-1">
              {stats.lowStockProducts.map((p) => (
                <li key={p._id}>
                  {p.name} — <span className="ink-oxblood font-medium">{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
