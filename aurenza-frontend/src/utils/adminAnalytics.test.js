import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdminDashboardModel } from './adminAnalytics.js';

test('buildAdminDashboardModel uses live API revenue, orders, and status breakdown when available', () => {
  const model = buildAdminDashboardModel({
    dashboardStats: {
      totalRevenue: 150000,
      totalOrders: 10,
      totalCustomers: 8,
      pendingOrders: 2,
      processingOrders: 3,
      lowStockProducts: [{ _id: 'p1', name: 'Ring', stock: 2 }],
      statusBreakdown: { pending: 2, shipped: 3, delivered: 5 },
      bestSellers: [{ name: 'Solstice Medallion', units: 7, revenue: 59500 }],
    },
    analyticsData: {
      byDay: [
        { _id: '2026-12-01', revenue: 45000, orders: 3 },
        { _id: '2026-12-05', revenue: 105000, orders: 7 },
      ],
    },
    days: 30,
    now: new Date('2026-12-08T00:00:00Z'),
  });

  const revKpi = model.kpis.find((k) => k.id === 'revenue');
  const aovKpi = model.kpis.find((k) => k.id === 'aov');
  const pendingKpi = model.kpis.find((k) => k.id === 'pending');
  assert.equal(revKpi.value, 150000);
  assert.equal(revKpi.href, '/admin/orders');
  assert.equal(aovKpi.value, 15000);
  assert.equal(pendingKpi.value, 2);
  assert.equal(pendingKpi.href, '/admin/orders?orderStatus=pending');
  assert.equal(model.hasTimeSeries, true);
  assert.equal(model.hasStatusData, true);
  assert.equal(model.hasTopProducts, true);
  assert.equal(model.lowStockList.length, 1);
});

test('buildAdminDashboardModel returns honest empty arrays and zero metrics when DB is empty', () => {
  const model = buildAdminDashboardModel({
    dashboardStats: { totalRevenue: 0, totalOrders: 0, totalCustomers: 0, statusBreakdown: {} },
    products: [{ _id: 'p2', name: 'Empty Stock Cuff', stock: 0, price: 9000 }],
    days: 7,
    now: new Date('2026-12-08T00:00:00Z'),
  });

  const revKpi = model.kpis.find((k) => k.id === 'revenue');
  const aovKpi = model.kpis.find((k) => k.id === 'aov');
  assert.equal(revKpi.value, 0);
  assert.equal(aovKpi.value, 0);
  assert.equal(model.hasTimeSeries, false);
  assert.equal(model.timeSeries.length, 0);
  assert.equal(model.hasCategorySales, false);
  assert.equal(model.categorySales.length, 0);
  assert.equal(model.hasTopProducts, false);
  assert.equal(model.topProducts.length, 0);
  assert.equal(model.hasStatusData, false);
  assert.equal(model.outOfStockList.length, 1);
  assert.equal(model.outOfStockList[0].name, 'Empty Stock Cuff');
});
