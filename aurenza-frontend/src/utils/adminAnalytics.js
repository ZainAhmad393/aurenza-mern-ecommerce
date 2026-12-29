const DAY_LABEL_FMT = new Intl.DateTimeFormat('en-PK', {
  month: 'short',
  day: 'numeric',
});

/**
 * Pure transformation layer for the AURENZA Admin Dashboard.
 * Strictly uses live API data — zero fabricated revenue, orders, or funnel benchmarks.
 */
export function buildAdminDashboardModel({
  dashboardStats = null,
  analyticsData = null,
  orders = [],
  products = [],
  days = 30,
  now = new Date(),
} = {}) {
  const liveRevenue = Number(dashboardStats?.totalRevenue || 0);
  const liveOrders = Number(dashboardStats?.totalOrders || 0);
  const liveCustomers = Number(dashboardStats?.totalCustomers || 0);
  const pendingOrders = Number(dashboardStats?.pendingOrders || 0);
  const processingOrders = Number(dashboardStats?.processingOrders || 0);

  const avgOrderValue =
    liveOrders > 0 && liveRevenue > 0
      ? Math.round(liveRevenue / liveOrders)
      : Number(analyticsData?.averageOrderValue || 0);

  const lowStockList =
    Array.isArray(dashboardStats?.lowStockProducts) && dashboardStats.lowStockProducts.length > 0
      ? dashboardStats.lowStockProducts
      : products.filter((p) => Number(p.stock || 0) > 0 && Number(p.stock || 0) <= 5);

  const outOfStockList = products.filter((p) => Number(p.stock || 0) <= 0);

  const kpis = [
    {
      id: 'revenue',
      icon: 'revenue',
      label: 'Total Revenue',
      value: liveRevenue,
      format: 'pkr',
      badge: liveOrders > 0 ? `${liveOrders} orders` : 'No orders yet',
      note: 'Paid atelier orders',
      href: '/admin/orders',
    },
    {
      id: 'orders',
      icon: 'orders',
      label: 'Total Orders',
      value: liveOrders,
      format: 'number',
      badge: `${pendingOrders} pending`,
      note: `${processingOrders} processing`,
      href: '/admin/orders',
    },
    {
      id: 'pending',
      icon: 'pending',
      label: 'Pending Confirmation',
      value: pendingOrders,
      format: 'number',
      badge: pendingOrders > 0 ? 'Needs review' : 'Clear',
      note: 'Awaiting dispatch check',
      href: '/admin/orders?orderStatus=pending',
    },
    {
      id: 'customers',
      icon: 'customers',
      label: 'Customers',
      value: liveCustomers,
      format: 'number',
      badge: 'Registered',
      note: 'Client accounts',
      href: '/admin/customers',
    },
    {
      id: 'aov',
      icon: 'aov',
      label: 'Avg Order Value',
      value: avgOrderValue,
      format: 'pkr',
      badge: liveOrders > 0 ? 'Live mean' : 'Awaiting orders',
      note: liveOrders > 0 ? 'Settled basket average' : 'Calculated after first order',
      href: '/admin/orders',
    },
    {
      id: 'low-stock',
      icon: 'lowStock',
      label: 'Low Stock Alerts',
      value: lowStockList.length + outOfStockList.length,
      format: 'number',
      badge: outOfStockList.length > 0 ? `${outOfStockList.length} out` : 'Healthy',
      note: `${lowStockList.length} low · ${outOfStockList.length} sold out`,
      href: '/admin/inventory',
    },
  ];

  // 1 & 2: Revenue line + Orders bar series (strictly real API rows)
  const liveByDay = Array.isArray(analyticsData?.byDay) ? analyticsData.byDay : [];
  const safeDays = Number(days) > 0 ? Number(days) : 30;
  const cutoff = new Date(now.getTime() - safeDays * 86400000).toISOString().slice(0, 10);
  const timeSeries = liveByDay
    .filter((row) => String(row._id || '') >= cutoff)
    .map((row) => {
      const dt = new Date(`${row._id}T00:00:00Z`);
      return {
        key: row._id,
        label: Number.isNaN(dt.getTime()) ? row._id : DAY_LABEL_FMT.format(dt),
        revenue: Number(row.revenue || 0),
        orders: Number(row.orders || 0),
      };
    });

  // 3: Sales by Category donut (derived strictly from real orders)
  const catBuckets = new Map();
  if (Array.isArray(orders) && orders.length > 0 && Array.isArray(products) && products.length > 0) {
    const prodCategory = new Map(
      products.map((p) => [String(p._id), p.category?.name || 'Uncategorized'])
    );
    orders.forEach((order) => {
      if (['cancelled', 'returned'].includes(order?.orderStatus)) return;
      (order.items || []).forEach((it) => {
        const cat = prodCategory.get(String(it.product)) || 'Uncategorized';
        const cur = catBuckets.get(cat) || { name: cat, revenue: 0, units: 0 };
        cur.revenue += Number(it.price || 0) * Number(it.quantity || 1);
        cur.units += Number(it.quantity || 1);
        catBuckets.set(cat, cur);
      });
    });
  }
  const categorySales = Array.from(catBuckets.values()).sort((a, b) => b.revenue - a.revenue);

  // 4: Top Selling Products (strictly real API rankings)
  const rawTop = (analyticsData?.topProducts?.length ? analyticsData.topProducts : dashboardStats?.bestSellers) || [];
  const topProducts = rawTop.slice(0, 5).map((p) => ({
    name: String(p.name || 'Piece').slice(0, 26),
    units: Number(p.units || p.salesCount || 0),
    revenue: Number(p.revenue || Number(p.price || 0) * Number(p.salesCount || 0)),
  }));

  // 5: Order Status Breakdown (real DB counts only)
  const breakdown = dashboardStats?.statusBreakdown || {};
  const statusKeys = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  const statusSeries = statusKeys.map((k) => ({
    status: k.charAt(0).toUpperCase() + k.slice(1),
    key: k,
    count: Number(breakdown[k] || 0),
  }));
  const totalStatusCount = statusSeries.reduce((s, r) => s + r.count, 0);

  return {
    kpis,
    timeSeries,
    hasTimeSeries: timeSeries.length > 0,
    categorySales,
    hasCategorySales: categorySales.length > 0,
    topProducts,
    hasTopProducts: topProducts.length > 0,
    statusSeries,
    hasStatusData: totalStatusCount > 0,
    lowStockList,
    outOfStockList,
  };
}
