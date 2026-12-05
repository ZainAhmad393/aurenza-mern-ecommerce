import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';

const StatCard = ({ label, value, to, note }) => {
  const inner = (
    <div className="paper-box p-5 md:p-6 h-full transition-colors hover:border-[var(--brass)]">
      <p className="label-caps">{label}</p>
      <p className="text-3xl font-display mt-2">{value}</p>
      {note && <p className="text-xs ink-muted mt-1.5">{note}</p>}
    </div>
  );

  return to ? (
    <Link to={to} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
};

const STATUS_LABELS = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api
      .get('/admin/dashboard')
      .then((res) => setStats(res.data))
      .catch((err) =>
        setError(err.userMessage || err.response?.data?.message || 'Could not load dashboard data.')
      );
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

  const breakdown = stats.statusBreakdown || {};
  const maxStatusCount = Math.max(
    1,
    ...STATUS_LABELS.map((key) => Number(breakdown[key] || 0))
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps">Atelier Overview</p>
          <h1 className="text-3xl font-display mt-1">Dashboard</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/orders" className="btn-outline">
            Manage orders
          </Link>
          <button type="button" onClick={load} className="btn-outline">
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Revenue (Paid)"
          value={`Rs. ${Number(stats.totalRevenue || 0).toLocaleString('en-PK')}`}
          to="/admin/orders"
          note="View settled parcels →"
        />
        <StatCard
          label="Total Orders"
          value={stats.totalOrders}
          to="/admin/orders"
          note={`${stats.pendingOrders} awaiting action`}
        />
        <StatCard
          label="Customers"
          value={stats.totalCustomers}
          to="/admin/customers"
          note="Directory & broadcast →"
        />
        <StatCard
          label="Catalogue Plates"
          value={stats.totalProducts}
          to="/admin/inventory"
          note={`${stats.lowStockProducts?.length || 0} low stock alert(s)`}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Order Status Breakdown */}
        <section className="paper-box p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl">Fulfillment Pipeline</h2>
            <Link to="/admin/orders" className="text-xs underline ink-brass">
              Open queue →
            </Link>
          </div>
          <div className="space-y-3">
            {STATUS_LABELS.map((status) => {
              const count = Number(breakdown[status] || 0);
              const pct = Math.round((count / maxStatusCount) * 100);
              return (
                <div key={status} className="grid grid-cols-[96px_1fr_40px] items-center gap-3 text-xs">
                  <span className="capitalize ink-soft">{status}</span>
                  <progress
                    className="catalogue-progress"
                    value={pct}
                    max={100}
                    aria-label={`${status} orders`}
                  />
                  <span className="text-right font-medium">{count}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Low Stock Alerts & Top Sellers */}
        <div className="space-y-6">
          <section className="paper-box p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-xl">Low Stock Alerts</h2>
              <Link to="/admin/inventory" className="text-xs underline ink-brass">
                Adjust stock →
              </Link>
            </div>
            {stats.lowStockProducts?.length === 0 ? (
              <p className="text-sm ink-muted">All stock levels healthy.</p>
            ) : (
              <ul className="text-sm space-y-2">
                {stats.lowStockProducts.map((p) => (
                  <li key={p._id} className="flex items-center justify-between border-t hairline-rule pt-2 first:border-t-0 first:pt-0">
                    <span className="truncate pr-3">{p.name}</span>
                    <span className="ink-oxblood font-medium shrink-0">{p.stock} left</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="paper-box p-6">
            <p className="label-caps mb-3">Top Selling Plates</p>
            {!stats.bestSellers?.length ? (
              <p className="text-sm ink-muted">No recorded plate sales yet.</p>
            ) : (
              <ul className="text-sm space-y-2">
                {stats.bestSellers.map((p) => (
                  <li key={p._id} className="flex items-center justify-between border-t hairline-rule pt-2 first:border-t-0 first:pt-0">
                    <span className="truncate pr-3">{p.name}</span>
                    <span className="ink-brass font-medium shrink-0">
                      {p.salesCount || 0} sold · Rs. {Number(p.price || 0).toLocaleString('en-PK')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Recent Orders */}
      <section className="paper-box p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-xl">Recent Orders</h2>
          <Link to="/admin/orders" className="text-xs underline ink-brass">
            All orders →
          </Link>
        </div>
        {!stats.recentOrders?.length ? (
          <p className="text-sm ink-muted">No orders recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((o) => (
                  <tr key={o._id}>
                    <td className="font-medium">{o.orderNumber}</td>
                    <td>{o.user?.name || o.guestInfo?.name || 'Guest'}</td>
                    <td className="capitalize">{String(o.paymentMethod || '').replace('_', ' ')}</td>
                    <td className="capitalize">{o.orderStatus}</td>
                    <td className="text-right font-medium ink-brass">
                      Rs. {Number(o.totalPrice || 0).toLocaleString('en-PK')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminDashboard;
