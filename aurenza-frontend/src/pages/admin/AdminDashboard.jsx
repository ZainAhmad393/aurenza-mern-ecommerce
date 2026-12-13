import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BarChart3,
  ClipboardList,
  Download,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingCart,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/axios';
import { buildAdminDashboardModel } from '../../utils/adminAnalytics';

const CHART_COLORS = ['#0F3D33', '#C4A259', '#4A4945', '#181816', '#8C2D2D'];

const KPI_ICONS = {
  revenue: Banknote,
  orders: Package,
  customers: Users,
  conversion: ShoppingCart,
  aov: TrendingUp,
};

const STATUS_BADGE = {
  pending: 'catalogue-badge-brass',
  confirmed: 'catalogue-badge-ink',
  processing: 'catalogue-badge-brass',
  shipped: 'catalogue-badge-ink',
  delivered: 'catalogue-badge-green',
  cancelled: 'catalogue-badge-oxblood',
  returned: 'catalogue-badge-oxblood',
};

function AnimatedCounter({ value, format }) {
  const [display, setDisplay] = useState(Number(value) || 0);

  useEffect(() => {
    const target = Number(value) || 0;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(target);
      return undefined;
    }

    let frame;
    const start = performance.now();
    const duration = 620;
    const initial = 0;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(initial + (target - initial) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (format === 'pkr') {
    return <>Rs. {Math.round(display).toLocaleString('en-PK')}</>;
  }
  if (format === 'percent') {
    return <>{display.toFixed(1)}%</>;
  }
  return <>{Math.round(display).toLocaleString('en-PK')}</>;
}

const ChartHeader = ({ title, subtitle, isSample, rightSlot }) => (
  <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
    <div>
      <div className="flex items-center gap-2">
        <h2 className="font-display text-xl">{title}</h2>
        {isSample && (
          <span
            className="text-xs font-medium px-2.5 py-0.5 rounded-[var(--radius)] border border-[var(--color-accent)] text-[var(--color-accent-text)] bg-[var(--color-surface-subtle)]"
            title="Live database records are empty for this series; showing sample figures"
          >
            Sample
          </span>
        )}
      </div>
      {subtitle && <p className="text-xs ink-muted mt-0.5">{subtitle}</p>}
    </div>
    {rightSlot}
  </div>
);

const AdminDashboard = () => {
  const [dashboardStats, setDashboardStats] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rangeDays, setRangeDays] = useState(30);

  // Recent Orders table interactive filters + Drawer
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [orderSort, setOrderSort] = useState('date-desc');
  const [orderPage, setOrderPage] = useState(1);
  const [drawerOrder, setDrawerOrder] = useState(null);
  const [drawerStatus, setDrawerStatus] = useState('pending');
  const [drawerCourier, setDrawerCourier] = useState('');
  const [drawerTracking, setDrawerTracking] = useState('');
  const [savingDrawer, setSavingDrawer] = useState(false);

  const openOrderDrawer = (o) => {
    setDrawerOrder(o);
    setDrawerStatus(o.orderStatus || 'pending');
    setDrawerCourier(o.courier || '');
    setDrawerTracking(o.trackingNumber || '');
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const fromDate = new Date(Date.now() - rangeDays * 86400000).toISOString();
      const [dashRes, analyticsRes, ordersRes, prodRes] = await Promise.allSettled([
        api.get('/admin/dashboard'),
        api.get('/admin/ops/analytics', { params: { from: fromDate } }),
        api.get('/orders/all', { params: { limit: 50 } }),
        api.get('/products', { params: { limit: 50 } }),
      ]);

      if (dashRes.status === 'fulfilled') {
        setDashboardStats(dashRes.value.data);
      } else {
        throw dashRes.reason;
      }

      setAnalyticsData(analyticsRes.status === 'fulfilled' ? analyticsRes.value.data : null);
      setOrders(ordersRes.status === 'fulfilled' ? ordersRes.value.data?.items || [] : []);
      setProducts(
        prodRes.status === 'fulfilled'
          ? prodRes.value.data?.products || prodRes.value.data?.items || []
          : []
      );
    } catch (err) {
      setError(err?.userMessage || err?.response?.data?.message || 'Could not load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const model = useMemo(
    () =>
      buildAdminDashboardModel({
        dashboardStats,
        analyticsData,
        orders: orders.length ? orders : dashboardStats?.recentOrders || [],
        products,
        days: rangeDays,
      }),
    [dashboardStats, analyticsData, orders, products, rangeDays]
  );

  // Recent Orders Table source, filter, sort & paginate
  const allRecentOrders = useMemo(() => {
    const raw = orders.length ? orders : dashboardStats?.recentOrders || [];
    const q = orderSearch.trim().toLowerCase();
    const filtered = raw.filter((o) => {
      if (orderStatusFilter && o.orderStatus !== orderStatusFilter) return false;
      if (!q) return true;
      const hay = `${o.orderNumber || ''} ${o.user?.name || ''} ${o.guestInfo?.name || ''} ${o.shippingAddress?.city || ''}`.toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (orderSort === 'total-desc') return Number(b.totalPrice || 0) - Number(a.totalPrice || 0);
      if (orderSort === 'total-asc') return Number(a.totalPrice || 0) - Number(b.totalPrice || 0);
      if (orderSort === 'date-asc') return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
    return sorted;
  }, [orders, dashboardStats, orderSearch, orderStatusFilter, orderSort]);

  const perPage = 6;
  const totalPages = Math.max(1, Math.ceil(allRecentOrders.length / perPage));
  const pagedOrders = useMemo(() => {
    const safePage = Math.min(orderPage, totalPages);
    return allRecentOrders.slice((safePage - 1) * perPage, safePage * perPage);
  }, [allRecentOrders, orderPage, totalPages]);

  const handleExportCSV = async () => {
    try {
      const res = await api.get('/admin/ops/reports/orders.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'aurenza-orders.csv';
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Orders CSV exported.');
    } catch {
      const headers = ['orderNumber', 'customer', 'status', 'paymentMethod', 'totalPKR', 'createdAt'];
      const rows = allRecentOrders.map((o) => [
        o.orderNumber || '',
        o.user?.name || o.guestInfo?.name || 'Guest',
        o.orderStatus || '',
        o.paymentMethod || '',
        Number(o.totalPrice || 0),
        o.createdAt || '',
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'aurenza-orders.csv';
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Exported loaded orders to CSV.');
    }
  };

  const handleExportInventoryCSV = () => {
    const list = products || [];
    if (!list.length) return toast.error('No inventory records loaded yet.');
    const headers = ['sku', 'name', 'category', 'pricePKR', 'stock', 'status'];
    const rows = list.map((p) => [
      p.sku || '',
      p.name || '',
      typeof p.category === 'object' ? p.category?.name || '' : p.category || '',
      Number(p.price || 0),
      Number(p.stock || 0),
      p.isActive !== false ? 'active' : 'inactive',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aurenza-inventory.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Inventory CSV exported.');
  };

  const saveDrawerDispatch = async (e) => {
    e.preventDefault();
    if (!drawerOrder?._id) return;
    setSavingDrawer(true);
    try {
      const { data } = await api.put(`/orders/${drawerOrder._id}/status`, {
        orderStatus: drawerStatus,
        courier: drawerCourier.trim(),
        trackingNumber: drawerTracking.trim(),
      });
      setDrawerOrder(data);
      toast.success(`Order ${data.orderNumber} updated.`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.userMessage || 'Could not update order.');
    } finally {
      setSavingDrawer(false);
    }
  };

  if (loading && !dashboardStats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="paper-box p-5 space-y-3">
              <div className="skeleton-block h-3 w-24" />
              <div className="skeleton-block h-8 w-32" />
              <div className="skeleton-block h-3 w-20" />
            </div>
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="paper-box p-6 h-80 skeleton-block" />
          <div className="paper-box p-6 h-80 skeleton-block" />
        </div>
      </div>
    );
  }

  if (error && !dashboardStats) {
    return (
      <div role="alert" className="catalogue-alert-error">
        <p className="font-medium">{error}</p>
        <button type="button" className="btn-secondary mt-4" onClick={loadAll}>
          <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Retry Dashboard</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium ink-muted inline-flex items-center gap-1.5">
            <BarChart3 size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>AURENZA Operations &amp; Analytics</span>
          </p>
          <h1 className="text-3xl font-display mt-1">Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/admin/products?new=1" className="btn-primary py-2 px-4 min-h-[40px]">
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Add Product</span>
          </Link>
          <Link to="/admin/operations?tab=settings" className="btn-secondary py-2 px-4 min-h-[40px]">
            <Settings size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Studio Controls</span>
          </Link>
          <Link to="/admin/operations?tab=emails" className="btn-secondary py-2 px-4 min-h-[40px]">
            <Mail size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Email Outbox</span>
          </Link>
          <Link to="/admin/operations?tab=coupons" className="btn-secondary py-2 px-4 min-h-[40px]">
            <Tag size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Create Coupon</span>
          </Link>
          <button type="button" onClick={handleExportCSV} className="btn-secondary py-2 px-4 min-h-[40px]">
            <Download size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Export Orders CSV</span>
          </button>
          <button type="button" onClick={handleExportInventoryCSV} className="btn-secondary py-2 px-4 min-h-[40px]">
            <ClipboardList size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Export Inventory</span>
          </button>
          <button type="button" onClick={loadAll} className="btn-secondary py-2 px-4 min-h-[40px]">
            <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 5 Animated KPI Stat Cards */}
      <section aria-label="Key store metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {model.kpis.map((kpi) => {
          const KpiIcon = KPI_ICONS[kpi.icon] || Banknote;
          return (
            <div key={kpi.id} className="paper-box p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-[var(--radius)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-primary)] shrink-0"
                    aria-hidden="true"
                  >
                    <KpiIcon size={17} strokeWidth={1.5} />
                  </span>
                  <p className="text-xs font-medium ink-muted truncate">{kpi.label}</p>
                </div>
                <span className={`text-xs font-semibold shrink-0 inline-flex items-center gap-0.5 ${kpi.trendUp ? 'admin-accent-text' : 'ink-oxblood'}`}>
                  {kpi.trendUp ? <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" /> : <ArrowDownRight size={13} strokeWidth={1.5} aria-hidden="true" />}
                  <span>{kpi.trend}</span>
                </span>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-display font-semibold">
                  <AnimatedCounter value={kpi.value} format={kpi.format} />
                </p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="text-xs ink-muted">{kpi.note}</p>
                  {kpi.isSample && (
                    <span className="text-[11px] font-medium text-[var(--color-accent-text)]">
                      Sample
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Row 1 of Recharts: Revenue Line + Orders Bar */}
      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-6">
        <section className="paper-box p-6">
          <ChartHeader
            title="Revenue Trend (PKR)"
            subtitle="Paid studio orders over the selected timeframe"
            isSample={model.timeSeriesIsSample}
            rightSlot={
              <div className="flex gap-1.5" role="group" aria-label="Revenue timeframe">
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRangeDays(d)}
                    aria-pressed={rangeDays === d}
                    className={`chip px-3 py-1 min-h-[32px] ${rangeDays === d ? 'is-selected' : ''}`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            }
          />
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={model.timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="azRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F3D33" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0F3D33" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(24,24,22,0.08)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#63615B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#63615B' }} width={58} />
                <Tooltip
                  formatter={(v) => [`Rs. ${Number(v).toLocaleString('en-PK')}`, 'Revenue']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E4E0D6', background: '#FFFFFF', color: '#181816' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#0F3D33" strokeWidth={2.5} fill="url(#azRevGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="paper-box p-6">
          <ChartHeader
            title="Orders by Day"
            subtitle="Daily parcel count across checkout methods"
            isSample={model.timeSeriesIsSample}
          />
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={model.timeSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(24,24,22,0.08)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#63615B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#63615B' }} />
                <Tooltip
                  formatter={(v) => [`${v} orders`, 'Parcels']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E4E0D6', background: '#FFFFFF', color: '#181816' }}
                />
                <Bar dataKey="orders" fill="#C4A259" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2 of Recharts: Sales by Category Donut + Top 5 Products Horizontal Bar + Status Breakdown */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="paper-box p-6">
          <ChartHeader
            title="Sales by Category"
            subtitle="Revenue share across collections"
            isSample={model.categoryIsSample}
          />
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={model.categorySales}
                  dataKey="revenue"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {model.categorySales.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [`Rs. ${Number(v).toLocaleString('en-PK')}`, 'Revenue']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E4E0D6', background: '#FFFFFF', color: '#181816' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {model.categorySales.map((cat, idx) => (
              <span key={cat.name} className="inline-flex items-center gap-1.5 text-xs ink-soft">
                <span
                  className="w-2.5 h-2.5 rounded-[var(--radius)] inline-block"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                {cat.name}
              </span>
            ))}
          </div>
        </section>

        <section className="paper-box p-6">
          <ChartHeader
            title="Top 5 Selling Pieces"
            subtitle="Units ordered across the storefront"
            isSample={model.topProductsIsSample}
          />
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={model.topProducts}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(24,24,22,0.08)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#63615B' }} />
                <YAxis type="category" dataKey="name" width={118} tick={{ fontSize: 11, fill: '#63615B' }} />
                <Tooltip
                  formatter={(v) => [`${v} units`, 'Sold']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E4E0D6', background: '#FFFFFF', color: '#181816' }}
                />
                <Bar dataKey="units" fill="#0F3D33" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="paper-box p-6">
          <ChartHeader
            title="Order Status Breakdown"
            subtitle="Current fulfillment stage distribution"
            isSample={model.statusIsSample}
          />
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={model.statusSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(24,24,22,0.08)" />
                <XAxis dataKey="status" tick={{ fontSize: 10.5, fill: '#63615B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#63615B' }} />
                <Tooltip
                  formatter={(v) => [`${v} orders`, 'Count']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E4E0D6', background: '#FFFFFF', color: '#181816' }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {model.statusSeries.map((entry, idx) => (
                    <Cell key={entry.key} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Low Stock & Out-of-Stock Lists */}
      <div className="grid md:grid-cols-2 gap-6">
        <section className="paper-box p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl inline-flex items-center gap-2">
              <AlertTriangle size={18} strokeWidth={1.5} className="text-[var(--color-accent-text)]" aria-hidden="true" />
              <span>Low Stock Alerts (≤ 5)</span>
            </h2>
            <Link to="/admin/inventory" className="text-xs underline text-[var(--color-primary)] inline-flex items-center gap-1">
              <span>Adjust stock</span>
              <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
          {model.lowStockList.length === 0 ? (
            <p className="text-sm ink-muted">All active pieces are comfortably stocked.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {model.lowStockList.slice(0, 6).map((p) => (
                <li
                  key={p._id || p.name}
                  className="flex items-center justify-between border-t hairline-rule pt-2.5 first:border-t-0 first:pt-0"
                >
                  <span className="truncate pr-3 font-medium">{p.name}</span>
                  <span className="catalogue-badge-brass shrink-0">{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="paper-box p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl inline-flex items-center gap-2">
              <Package size={18} strokeWidth={1.5} className="text-[var(--color-danger)]" aria-hidden="true" />
              <span>Out-of-Stock Pieces</span>
            </h2>
            <Link to="/admin/products" className="text-xs underline text-[var(--color-primary)] inline-flex items-center gap-1">
              <span>Manage catalogue</span>
              <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
          {model.outOfStockList.length === 0 ? (
            <p className="text-sm ink-muted">Zero pieces are completely out of stock.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {model.outOfStockList.slice(0, 6).map((p) => (
                <li
                  key={p._id || p.name}
                  className="flex items-center justify-between border-t hairline-rule pt-2.5 first:border-t-0 first:pt-0"
                >
                  <span className="truncate pr-3 font-medium">{p.name}</span>
                  <span className="catalogue-badge-oxblood shrink-0">Out of stock</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Orders Interactive Table with Search, Filter, Sort, Pagination & Drawer */}
      <section className="paper-box p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl inline-flex items-center gap-2">
              <Package size={20} strokeWidth={1.5} className="text-[var(--color-primary)]" aria-hidden="true" />
              <span>Recent Orders</span>
            </h2>
            <p className="text-xs ink-muted mt-0.5">
              Click any order row to inspect parcel details or jump to fulfillment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <input
              type="search"
              aria-label="Search recent orders"
              value={orderSearch}
              onChange={(e) => {
                setOrderSearch(e.target.value);
                setOrderPage(1);
              }}
              placeholder="Search order # or customer…"
              className="px-3 py-2 text-sm min-w-[210px]"
            />
            <select
              aria-label="Filter recent orders by status"
              value={orderStatusFilter}
              onChange={(e) => {
                setOrderStatusFilter(e.target.value);
                setOrderPage(1);
              }}
              className="px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort recent orders"
              value={orderSort}
              onChange={(e) => setOrderSort(e.target.value)}
              className="px-3 py-2 text-sm"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="total-desc">Highest PKR</option>
              <option value="total-asc">Lowest PKR</option>
            </select>
          </div>
        </div>

        {pagedOrders.length === 0 ? (
          <div className="py-10 text-center text-sm ink-muted border-t hairline-rule">
            No recent orders match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Payment (PKR)</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Inspect</th>
                </tr>
              </thead>
              <tbody>
                {pagedOrders.map((o) => (
                  <tr
                    key={o._id || o.orderNumber}
                    className="cursor-pointer"
                    onClick={() => openOrderDrawer(o)}
                  >
                    <td className="font-medium">{o.orderNumber}</td>
                    <td>{o.user?.name || o.guestInfo?.name || 'Guest Collector'}</td>
                    <td className="capitalize">{String(o.paymentMethod || 'cod').replace('_', ' ')}</td>
                    <td>
                      <span className={STATUS_BADGE[o.orderStatus] || 'catalogue-badge-ink'}>
                        {o.orderStatus}
                      </span>
                    </td>
                    <td className="text-right font-semibold text-[var(--color-accent-text)]">
                      Rs. {Number(o.totalPrice || 0).toLocaleString('en-PK')}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openOrderDrawer(o);
                        }}
                        className="btn-secondary px-3 py-1 min-h-[32px]"
                      >
                        <span>View</span>
                        <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 mt-4 border-t hairline-rule text-xs ink-muted">
            <span>
              Page {Math.min(orderPage, totalPages)} of {totalPages} ({allRecentOrders.length} orders)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={orderPage <= 1}
                onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1 min-h-[32px]"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={orderPage >= totalPages}
                onClick={() => setOrderPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary px-3 py-1 min-h-[32px]"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Slide-over Order Detail Drawer */}
      {drawerOrder && (
        <div
          className="az-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Order details ${drawerOrder.orderNumber}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOrder(null);
          }}
        >
          <div className="bag-drawer p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b hairline-rule">
              <div>
                <p className="text-xs font-medium ink-muted">Parcel Inspection</p>
                <h2 className="font-display text-2xl mt-0.5">{drawerOrder.orderNumber}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOrder(null)}
                className="btn-secondary px-3 py-1.5 min-h-[36px]"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="paper-box p-4 space-y-1">
                <p className="text-xs font-medium ink-muted mb-1">Collector</p>
                <p className="font-medium">
                  {drawerOrder.user?.name || drawerOrder.guestInfo?.name || 'Guest'}
                </p>
                <p className="ink-soft">
                  {drawerOrder.user?.email || drawerOrder.guestInfo?.email || 'No email provided'}
                </p>
                {drawerOrder.shippingAddress?.city && (
                  <p className="text-xs ink-muted">
                    {drawerOrder.shippingAddress.street}, {drawerOrder.shippingAddress.city}
                  </p>
                )}
              </div>

              <div className="paper-box p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium ink-muted">Status</span>
                  <span className={STATUS_BADGE[drawerOrder.orderStatus] || 'catalogue-badge-ink'}>
                    {drawerOrder.orderStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium ink-muted">Payment</span>
                  <span className="capitalize">
                    {String(drawerOrder.paymentMethod || 'cod').replace('_', ' ')} ({drawerOrder.paymentStatus || 'pending'})
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t hairline-rule">
                  <span className="text-xs font-medium ink-muted">Total (PKR)</span>
                  <span className="font-display text-xl admin-accent-text">
                    Rs. {Number(drawerOrder.totalPrice || 0).toLocaleString('en-PK')}
                  </span>
                </div>
              </div>

              {Array.isArray(drawerOrder.items) && drawerOrder.items.length > 0 && (
                <div className="paper-box p-4">
                  <p className="text-xs font-medium ink-muted mb-2">Pieces in Parcel</p>
                  <ul className="space-y-2">
                    {drawerOrder.items.map((it, idx) => (
                      <li key={idx} className="flex justify-between gap-2 text-xs border-t hairline-rule pt-2 first:border-t-0 first:pt-0">
                        <span>
                          {it.name} {it.variantSku ? `(${it.variantSku})` : ''} × {it.quantity}
                        </span>
                        <span className="font-medium">
                          Rs. {Number((it.price || 0) * (it.quantity || 1)).toLocaleString('en-PK')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <form onSubmit={saveDrawerDispatch} className="paper-box p-4 space-y-3">
                <p className="text-xs font-medium ink-muted">Quick Dispatch Update</p>
                <div className="space-y-2.5 text-xs">
                  <select
                    aria-label="Quick order status"
                    value={drawerStatus}
                    onChange={(e) => setDrawerStatus(e.target.value)}
                    disabled={['cancelled', 'returned'].includes(drawerOrder.orderStatus)}
                    className="w-full px-3 py-2 text-sm capitalize"
                  >
                    {[
                      drawerOrder.orderStatus,
                      ...({
                        pending: ['confirmed', 'cancelled'],
                        confirmed: ['processing', 'cancelled'],
                        processing: ['shipped', 'cancelled'],
                        shipped: ['delivered'],
                        delivered: ['returned'],
                      }[drawerOrder.orderStatus] || []),
                    ]
                      .filter((v, idx, arr) => arr.indexOf(v) === idx)
                      .map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                  </select>
                  <input
                    value={drawerCourier}
                    onChange={(e) => setDrawerCourier(e.target.value)}
                    placeholder="Courier (e.g. TCS Express)"
                    className="w-full px-3 py-2 text-sm"
                  />
                  <input
                    value={drawerTracking}
                    onChange={(e) => setDrawerTracking(e.target.value)}
                    placeholder="Waybill # (e.g. TCS-PK-88210)"
                    className="w-full px-3 py-2 text-sm"
                  />
                  <button type="submit" disabled={savingDrawer} className="btn-primary w-full py-2 min-h-[38px]">
                    {savingDrawer ? 'Saving…' : 'Save Dispatch'}
                  </button>
                </div>
              </form>

              <Link to="/admin/orders" className="btn-secondary w-full mt-2">
                <span>Open Full Orders Manager</span>
                <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
