import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  FileText,
  Gift,
  Image,
  Lock,
  Mail,
  MessageCircle,
  Package,
  Settings,
  Shield,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';
import { useStoreConfig } from '../../context/StoreConfigContext';
import { DEFAULT_STORE_CONFIG } from '../../utils/storeConfigHelpers';

const SECTIONS = [
  ['coupons', 'Coupons', Tag],
  ['reviews', 'Reviews', Star],
  ['settings', 'Studio controls', Settings],
  ['emails', 'Email Outbox', Mail],
  ['security', 'Security & Sessions', Shield],
  ['payments', 'Payment verification', Lock],
  ['inventory/movements', 'Stock movements', Package],
  ['restock-alerts', 'Restock alerts', Bell],
  ['tickets', 'Support', MessageCircle],
  ['customizations', 'Personalized requests', Sparkles],
  ['content', 'Store content', Image],
  ['analytics', 'Analytics & reports', TrendingUp],
  ['staff', 'Staff & permissions', Users],
  ['audit-logs', 'Audit log', FileText],
  ['notifications', 'Notifications', Bell],
];

const PERMISSIONS = [
  'products.read',
  'products.write',
  'orders.read',
  'orders.write',
  'inventory.read',
  'inventory.write',
  'customers.read',
  'customers.write',
  'reviews.moderate',
  'support.manage',
  'content.manage',
  'reports.read',
];

export default function AdminOperations() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshStoreConfig } = useStoreConfig();

  const initialTab = searchParams.get('tab');
  const validTabIds = SECTIONS.map(([id]) => id);
  const [tab, setTab] = useState(() =>
    initialTab && validTabIds.includes(initialTab) ? initialTab : 'coupons'
  );
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [coupon, setCoupon] = useState({
    code: '',
    type: 'percentage',
    value: '10',
    minOrderAmount: '0',
    isActive: true,
  });
  const [content, setContent] = useState({
    key: 'homepage-announcement',
    title: '',
    body: '',
    isPublished: false,
    sortOrder: 0,
  });
  const [staff, setStaff] = useState({
    name: '',
    email: '',
    password: '',
    permissions: ['products.read'],
  });
  const [studioConfig, setStudioConfig] = useState({
    ...DEFAULT_STORE_CONFIG,
    adminAlertEmail: 'zainahmad3393@gmail.com',
    marqueeText: DEFAULT_STORE_CONFIG.marqueeItems.join('\n'),
    smtpConfigured: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [emailOutbox, setEmailOutbox] = useState({ items: [], total: 0, smtpConfigured: false });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const [securityState, setSecurityState] = useState({ controls: [], securityEvents: [], recentAudit: [], smtpConfigured: false });
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [deleteCouponTarget, setDeleteCouponTarget] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyReference, setVerifyReference] = useState('');

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && validTabIds.includes(paramTab) && paramTab !== tab) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const selectTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'analytics') {
        const r = await api.get('/admin/ops/analytics');
        setSummary(r.data);
        setData([]);
      } else if (tab === 'settings') {
        const r = await api.get('/admin/ops/store-config');
        const cfg = r.data || {};
        setStudioConfig({
          ...DEFAULT_STORE_CONFIG,
          ...cfg,
          marqueeText: Array.isArray(cfg.marqueeItems)
            ? cfg.marqueeItems.join('\n')
            : DEFAULT_STORE_CONFIG.marqueeItems.join('\n'),
          smtpConfigured: Boolean(cfg.smtpConfigured),
        });
        setData([]);
        setSummary(null);
      } else if (tab === 'emails') {
        const r = await api.get('/admin/ops/emails', { params: { limit: 40 } });
        setEmailOutbox({
          items: r.data.items || [],
          total: r.data.total || 0,
          smtpConfigured: Boolean(r.data.smtpConfigured),
        });
        setData(r.data.items || []);
        setSummary({ total: r.data.total || 0 });
      } else if (tab === 'security') {
        const r = await api.get('/admin/ops/security');
        setSecurityState({
          controls: r.data.controls || [],
          securityEvents: r.data.securityEvents || [],
          recentAudit: r.data.recentAudit || [],
          smtpConfigured: Boolean(r.data.smtpConfigured),
        });
        setData([]);
        setSummary(null);
      } else {
        const endpoint = tab === 'payments' ? '/admin/ops/payments/pending' : `/admin/ops/${tab}`;
        const r = await api.get(endpoint);
        setData(r.data.items || r.data || []);
        setSummary(r.data.items ? { total: r.data.total } : null);
      }
    } catch (e) {
      setError(e.userMessage || 'Could not load this section. Check your account permissions.');
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tab]);

  const saveAllSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const marqueeItems = String(studioConfig.marqueeText || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const { marqueeText: _discard, smtpConfigured: _smtp, ...rest } = studioConfig;
      const { data: saved } = await api.put('/admin/ops/store-config', {
        ...rest,
        freeShippingThreshold: Number(studioConfig.freeShippingThreshold),
        standardShippingFee: Number(studioConfig.standardShippingFee),
        cedarBoxFee: Number(studioConfig.cedarBoxFee),
        marqueeItems: marqueeItems.length ? marqueeItems : DEFAULT_STORE_CONFIG.marqueeItems,
      });
      setStudioConfig({
        ...DEFAULT_STORE_CONFIG,
        ...saved,
        marqueeText: Array.isArray(saved.marqueeItems)
          ? saved.marqueeItems.join('\n')
          : DEFAULT_STORE_CONFIG.marqueeItems.join('\n'),
        smtpConfigured: Boolean(saved.smtpConfigured),
      });
      await refreshStoreConfig(saved);
      toast.success('All studio & storefront controls saved and live!');
    } catch (err) {
      toast.error(err?.userMessage || 'Could not save studio settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSendTestEmail = async (e) => {
    if (e) e.preventDefault();
    setSendingTestEmail(true);
    try {
      const { data: res } = await api.post('/admin/ops/emails/test', {
        to: testEmailTo.trim() || studioConfig.adminAlertEmail || undefined,
      });
      toast.success(res.message || 'Test email processed.');
      if (tab === 'emails') load();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.userMessage || 'Could not process test email.');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    setRevoking(true);
    try {
      const { data: res } = await api.post('/auth/revoke-sessions');
      toast.success(res.message || 'All active sessions invalidated.');
      setConfirmRevokeOpen(false);
      navigate('/admin/login');
    } catch (err) {
      toast.error(err?.userMessage || 'Could not revoke sessions.');
      setConfirmRevokeOpen(false);
    } finally {
      setRevoking(false);
    }
  };

  const createCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/ops/coupons', {
        ...coupon,
        value: Number(coupon.value),
        minOrderAmount: Number(coupon.minOrderAmount),
      });
      toast.success('Coupon created.');
      setCoupon({ ...coupon, code: '' });
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not create coupon.');
    }
  };

  const saveContent = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/ops/content', content);
      await refreshStoreConfig();
      toast.success('Content saved.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not save content.');
    }
  };

  const createStaff = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/ops/staff', staff);
      toast.success('Staff account created.');
      setStaff({ name: '', email: '', password: '', permissions: ['products.read'] });
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not create staff account.');
    }
  };

  const moderate = async (id, status) => {
    try {
      await api.put(`/admin/ops/reviews/${id}/moderate`, { status });
      toast.success('Review updated.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not moderate review.');
    }
  };

  const ticketUpdate = async (id, status) => {
    try {
      await api.put(`/admin/ops/tickets/${id}`, { status });
      toast.success('Ticket updated.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update ticket.');
    }
  };

  const customUpdate = async (id, status) => {
    try {
      await api.put(`/admin/ops/customizations/${id}`, { status });
      toast.success('Request updated.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update request.');
    }
  };

  const exportCSV = async () => {
    try {
      const r = await api.get('/admin/ops/reports/orders.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aurenza-orders.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e.userMessage || 'Export failed.');
    }
  };

  const confirmDeleteCoupon = async () => {
    if (!deleteCouponTarget) return;
    try {
      await api.delete(`/admin/ops/coupons/${deleteCouponTarget._id}`);
      toast.success(`Coupon ${deleteCouponTarget.code} deleted.`);
      setDeleteCouponTarget(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Delete failed');
      setDeleteCouponTarget(null);
    }
  };

  const submitVerifyPayment = async (e) => {
    e.preventDefault();
    if (!verifyTarget) return;
    if (verifyTarget.paymentMethod === 'bank_transfer' && !verifyReference.trim()) {
      toast.error('Please enter the verified bank transfer reference.');
      return;
    }
    try {
      await api.post(`/admin/ops/orders/${verifyTarget._id}/verify-payment`, {
        reference: verifyReference.trim(),
      });
      toast.success('Payment verified.');
      setVerifyTarget(null);
      setVerifyReference('');
      load();
    } catch (e2) {
      toast.error(e2.userMessage || 'Could not verify payment.');
    }
  };

  const markRestockNotified = async (alertId) => {
    try {
      await api.put(`/admin/ops/restock-alerts/${alertId}`, { status: 'notified' });
      toast.success('Waitlist entry marked notified & email triggered.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update restock alert.');
    }
  };

  const markNotificationRead = async (id) => {
    try {
      await api.put(`/admin/ops/notifications/${id}/read`);
      setData((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // silent
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api.put('/admin/ops/notifications/read-all');
      setData((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success('All admin notifications marked read.');
    } catch {
      toast.error('Could not update notifications.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium ink-muted">Operations &amp; Security</p>
        <h1 className="mt-1 font-display text-3xl">Studio Control Center</h1>
        <p className="mt-1 text-sm ink-muted">
          Control storefront copy, PKR pricing thresholds, email notifications, and security audit logs from one panel.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SECTIONS.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => selectTab(id)}
            aria-selected={tab === id}
            className={`chip ${tab === id ? 'is-selected' : ''}`}
          >
            <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="catalogue-alert-error text-sm">
          {error}
          <button type="button" className="ml-3 underline" onClick={load}>
            Retry
          </button>
        </div>
      )}

      {loading && <p className="text-sm ink-muted">Loading live data…</p>}

      {tab === 'coupons' && (
        <>
          <form onSubmit={createCoupon} className="paper-box p-5">
            <h2 className="mb-3 font-display text-2xl">Create promotion</h2>
            <div className="grid gap-3 md:grid-cols-4">
              <input
                className="px-3 py-2.5 text-sm"
                placeholder="Coupon code"
                value={coupon.code}
                onChange={(e) => setCoupon({ ...coupon, code: e.target.value.toUpperCase() })}
                required
              />
              <select
                className="px-3 py-2.5 text-sm"
                value={coupon.type}
                onChange={(e) => setCoupon({ ...coupon, type: e.target.value })}
              >
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed PKR</option>
              </select>
              <input
                className="px-3 py-2.5 text-sm"
                type="number"
                min="0.01"
                max={coupon.type === 'percentage' ? 100 : undefined}
                step="0.01"
                value={coupon.value}
                onChange={(e) => setCoupon({ ...coupon, value: e.target.value })}
                required
              />
              <input
                className="px-3 py-2.5 text-sm"
                type="number"
                min="0"
                placeholder="Minimum order"
                value={coupon.minOrderAmount}
                onChange={(e) => setCoupon({ ...coupon, minOrderAmount: e.target.value })}
              />
            </div>
            <button type="submit" className="btn-primary mt-4">
              Create coupon
            </button>
          </form>

          <div className="paper-box p-5">
            <h2 className="mb-3 font-display text-2xl">
              Coupons {summary?.total !== undefined && `(${summary.total})`}
            </h2>
            {data.length ? (
              data.map((c) => (
                <div key={c._id} className="flex flex-wrap justify-between gap-3 border-t hairline-rule py-3 text-sm">
                  <div>
                    <strong className="font-medium">{c.code}</strong>
                    <p className="ink-soft">
                      {c.type === 'percentage' ? `${c.value}% off` : `Rs. ${c.value} off`} · Used {c.usedCount}
                      {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={c.isActive ? 'catalogue-badge-green' : 'catalogue-badge-ink'}>
                      {c.isActive ? 'Active' : 'Disabled'}
                    </span>
                    <button
                      type="button"
                      className="btn-secondary px-3 py-1.5 min-h-[34px]"
                      onClick={async () => {
                        try {
                          await api.put(`/admin/ops/coupons/${c._id}`, { isActive: !c.isActive });
                          load();
                        } catch (e) {
                          toast.error(e.userMessage || 'Update failed');
                        }
                      }}
                    >
                      {c.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      className="text-xs ink-oxblood underline"
                      onClick={() => setDeleteCouponTarget(c)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              !loading && <p className="text-sm ink-muted">No coupons configured.</p>
            )}
          </div>
        </>
      )}

      {tab === 'settings' && (
        <form onSubmit={saveAllSettings} className="space-y-6">
          {/* Group 1: Storefront Hero, Announcements & Offers */}
          <section className="paper-box p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-rule pb-4">
              <div>
                <h2 className="font-display text-2xl inline-flex items-center gap-2">
                  <Sparkles size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
                  <span>Storefront Hero, Announcement &amp; Offers</span>
                </h2>
                <p className="text-xs ink-muted mt-0.5">
                  Control homepage text, announcement bar, active offer ribbon, and marquee benefits. Use *word* for italic gold accents.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(studioConfig.announcementActive)}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, announcementActive: e.target.checked }))
                  }
                />
                <span>Announcement Bar Live</span>
              </label>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cfg-ann-title" className="block text-xs font-medium ink-soft mb-1.5">Announcement Title</label>
                <input
                  id="cfg-ann-title"
                  value={studioConfig.announcementTitle}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, announcementTitle: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-ann-text" className="block text-xs font-medium ink-soft mb-1.5">Announcement Text</label>
                <input
                  id="cfg-ann-text"
                  value={studioConfig.announcementText}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, announcementText: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cfg-hero-eyebrow" className="block text-xs font-medium ink-soft mb-1.5">Hero Eyebrow</label>
                <input
                  id="cfg-hero-eyebrow"
                  value={studioConfig.heroEyebrow}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroEyebrow: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-hero-seal" className="block text-xs font-medium ink-soft mb-1.5">Rotating Seal Text</label>
                <input
                  id="cfg-hero-seal"
                  value={studioConfig.heroSealText}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroSealText: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="cfg-hero-title" className="block text-xs font-medium ink-soft mb-1.5">
                  Hero Headline (wrap *italic words* in asterisks)
                </label>
                <input
                  id="cfg-hero-title"
                  value={studioConfig.heroTitle}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroTitle: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="cfg-hero-sub" className="block text-xs font-medium ink-soft mb-1.5">Hero Subtitle</label>
                <textarea
                  id="cfg-hero-sub"
                  rows={2}
                  value={studioConfig.heroSubtitle}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroSubtitle: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cfg-cta1" className="block text-xs font-medium ink-soft mb-1.5">Primary CTA Label</label>
                <input
                  id="cfg-cta1"
                  value={studioConfig.heroPrimaryCtaText}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroPrimaryCtaText: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-cta2" className="block text-xs font-medium ink-soft mb-1.5">Secondary CTA Label</label>
                <input
                  id="cfg-cta2"
                  value={studioConfig.heroSecondaryCtaText}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, heroSecondaryCtaText: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cfg-offer-banner" className="flex items-center gap-1.5 text-xs font-medium ink-soft mb-1.5">
                  <Gift size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Active Promo Offer Strip (leave blank to hide)</span>
                </label>
                <input
                  id="cfg-offer-banner"
                  placeholder="e.g. Eid Privilege: 15% off Bridal Suites across Pakistan"
                  value={studioConfig.activeOfferBanner}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, activeOfferBanner: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-offer-code" className="flex items-center gap-1.5 text-xs font-medium ink-soft mb-1.5">
                  <Tag size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Promo Coupon Code Highlight</span>
                </label>
                <input
                  id="cfg-offer-code"
                  placeholder="e.g. AURENZA15"
                  value={studioConfig.activeOfferCode}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, activeOfferCode: e.target.value.toUpperCase() }))
                  }
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="cfg-marquee" className="block text-xs font-medium ink-soft mb-1.5">
                  Marquee Trust Ribbon Items (one per line)
                </label>
                <textarea
                  id="cfg-marquee"
                  rows={4}
                  value={studioConfig.marqueeText}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, marqueeText: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Group 2: PKR Delivery, Packaging & Settlement */}
          <section className="paper-box p-6 space-y-5">
            <div className="border-b hairline-rule pb-3">
              <h2 className="font-display text-2xl inline-flex items-center gap-2">
                <Truck size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
                <span>PKR Delivery, Packaging &amp; Bank Accounts</span>
              </h2>
              <p className="text-xs ink-muted mt-0.5">
                Applied instantaneously across Bag Drawer, Cart, Express Checkout, and Order Settlement.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="setting-free-ship" className="block text-xs font-medium ink-soft mb-1.5">
                  Free Shipping Threshold (PKR)
                </label>
                <input
                  id="setting-free-ship"
                  type="number"
                  min="0"
                  value={studioConfig.freeShippingThreshold}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, freeShippingThreshold: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="setting-std-ship" className="block text-xs font-medium ink-soft mb-1.5">
                  Standard Shipping Fee (PKR)
                </label>
                <input
                  id="setting-std-ship"
                  type="number"
                  min="0"
                  value={studioConfig.standardShippingFee}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, standardShippingFee: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="setting-cedar-fee" className="block text-xs font-medium ink-soft mb-1.5">
                  Cedar Gift Box Fee (PKR)
                </label>
                <input
                  id="setting-cedar-fee"
                  type="number"
                  min="0"
                  value={studioConfig.cedarBoxFee}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, cedarBoxFee: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="bank-meezan-title" className="block text-xs font-medium ink-soft mb-1.5">Meezan Account Title</label>
                <input
                  id="bank-meezan-title"
                  value={studioConfig.bankMeezanTitle}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankMeezanTitle: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="bank-meezan-acc" className="block text-xs font-medium ink-soft mb-1.5">Meezan Account #</label>
                <input
                  id="bank-meezan-acc"
                  value={studioConfig.bankMeezanAccount}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankMeezanAccount: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="setting-iban" className="block text-xs font-medium ink-soft mb-1.5">Meezan IBAN</label>
                <input
                  id="setting-iban"
                  value={studioConfig.bankMeezanIban}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankMeezanIban: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="bank-hbl-title" className="block text-xs font-medium ink-soft mb-1.5">HBL Title (Optional)</label>
                <input
                  id="bank-hbl-title"
                  value={studioConfig.bankHblTitle}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankHblTitle: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="bank-hbl-acc" className="block text-xs font-medium ink-soft mb-1.5">HBL Account #</label>
                <input
                  id="bank-hbl-acc"
                  value={studioConfig.bankHblAccount}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankHblAccount: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="bank-hbl-iban" className="block text-xs font-medium ink-soft mb-1.5">HBL IBAN</label>
                <input
                  id="bank-hbl-iban"
                  value={studioConfig.bankHblIban}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankHblIban: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="bank-instr" className="block text-xs font-medium ink-soft mb-1.5">Checkout Transfer Instructions</label>
                <input
                  id="bank-instr"
                  value={studioConfig.bankInstructions}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, bankInstructions: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Group 3: Concierge, Email Alerts & Socials */}
          <section className="paper-box p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-rule pb-3">
              <div>
                <h2 className="font-display text-2xl inline-flex items-center gap-2">
                  <Mail size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
                  <span>Concierge, Email Alerts &amp; Footer</span>
                </h2>
                <p className="text-xs ink-muted mt-0.5">
                  SMTP Status: {studioConfig.smtpConfigured ? 'Live SMTP active' : 'Outbox Preview Mode (emails recorded safely in Email Outbox)'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={sendingTestEmail}
                className="btn-secondary py-1.5 px-4 min-h-[36px]"
              >
                <Mail size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{sendingTestEmail ? 'Sending…' : 'Send Test Email'}</span>
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="setting-whatsapp" className="block text-xs font-medium ink-soft mb-1.5">Studio WhatsApp #</label>
                <input
                  id="setting-whatsapp"
                  value={studioConfig.studioWhatsapp}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, studioWhatsapp: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-support-email" className="block text-xs font-medium ink-soft mb-1.5">Support Email</label>
                <input
                  id="cfg-support-email"
                  type="email"
                  value={studioConfig.supportEmail}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, supportEmail: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-admin-alert-email" className="block text-xs font-medium ink-soft mb-1.5">Admin Order Alert Email</label>
                <input
                  id="cfg-admin-alert-email"
                  type="email"
                  value={studioConfig.adminAlertEmail || ''}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, adminAlertEmail: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="cfg-ig" className="block text-xs font-medium ink-soft mb-1.5">Instagram URL</label>
                <input
                  id="cfg-ig"
                  type="url"
                  placeholder="https://instagram.com/aurenza.atelier"
                  value={studioConfig.instagramUrl}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, instagramUrl: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-fb" className="block text-xs font-medium ink-soft mb-1.5">Facebook URL</label>
                <input
                  id="cfg-fb"
                  type="url"
                  placeholder="https://facebook.com/aurenza"
                  value={studioConfig.facebookUrl}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, facebookUrl: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cfg-tt" className="block text-xs font-medium ink-soft mb-1.5">TikTok URL</label>
                <input
                  id="cfg-tt"
                  type="url"
                  placeholder="https://tiktok.com/@aurenza"
                  value={studioConfig.tiktokUrl}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, tiktokUrl: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="cfg-footer-tagline" className="block text-xs font-medium ink-soft mb-1.5">Footer Brand Tagline</label>
                <input
                  id="cfg-footer-tagline"
                  value={studioConfig.footerTagline}
                  onChange={(e) => setStudioConfig((s) => ({ ...s, footerTagline: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(studioConfig.emailOrderAlertsEnabled)}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, emailOrderAlertsEnabled: e.target.checked }))
                  }
                />
                <span>Send Order Alerts &amp; Status Emails</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(studioConfig.emailBroadcastEnabled)}
                  onChange={(e) =>
                    setStudioConfig((s) => ({ ...s, emailBroadcastEnabled: e.target.checked }))
                  }
                />
                <span>Enable Promotional Offer Broadcasts</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t hairline-rule">
              <span className="text-xs ink-muted inline-flex items-center gap-1.5">
                <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Currency strictly locked to PKR (Rs.)</span>
              </span>
              <button type="submit" disabled={savingSettings} className="btn-primary">
                <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>{savingSettings ? 'Saving…' : 'Save Studio Controls'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {tab === 'emails' && (
        <div className="space-y-5">
          <div className="paper-box p-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl inline-flex items-center gap-2">
                <Mail size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
                <span>Atelier Email Dispatch Outbox ({emailOutbox.total})</span>
              </h2>
              <p className="text-xs ink-muted mt-1">
                {emailOutbox.smtpConfigured
                  ? 'Live SMTP transport is configured and delivering outbound emails.'
                  : 'SMTP env credentials are not set — every order receipt, welcome, restock alert, and offer broadcast is recorded here cleanly.'}
              </p>
            </div>
            <form onSubmit={handleSendTestEmail} className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                placeholder={studioConfig.adminAlertEmail || 'zainahmad3393@gmail.com'}
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                className="px-3 py-2 text-sm min-w-[220px]"
              />
              <button type="submit" disabled={sendingTestEmail} className="btn-primary py-2 px-4 min-h-[40px]">
                {sendingTestEmail ? 'Sending…' : 'Send Test Email'}
              </button>
            </form>
          </div>

          <div className="paper-box p-6">
            {emailOutbox.items.length === 0 ? (
              <p className="text-sm ink-muted">No outbound email dispatches recorded yet.</p>
            ) : (
              <div className="divide-y hairline-rule">
                {emailOutbox.items.map((log) => {
                  const recipientsText = Array.isArray(log.to)
                    ? `${log.to.slice(0, 3).join(', ')}${log.to.length > 3 ? ` (+${log.to.length - 3} more)` : ''}`
                    : String(log.to || '—');
                  const previewLine = log.previewText || log.preview || '';
                  const recipientCount = Number(log.recipientCount) || 1;
                  return (
                  <div key={log._id} className="py-4 flex flex-wrap items-start justify-between gap-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="font-medium">{log.subject}</strong>
                        <span className="catalogue-badge-ink text-[10px]">{log.type}</span>
                      </div>
                      <p className="text-xs ink-muted mt-1">
                        To: {recipientsText} ({recipientCount} recipient{recipientCount === 1 ? '' : 's'})
                      </p>
                      {previewLine && (
                        <p className="text-xs ink-soft mt-1.5 line-clamp-2">{previewLine}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span
                        className={
                          log.status === 'sent'
                            ? 'catalogue-badge-green'
                            : log.status === 'failed'
                            ? 'catalogue-badge-oxblood'
                            : 'catalogue-badge-brass'
                        }
                      >
                        {log.status === 'logged_no_smtp' ? 'Logged (Preview)' : log.status}
                      </span>
                      <p className="text-[11px] ink-muted">
                        {new Date(log.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-6">
          <section className="paper-box p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-rule pb-4">
              <div>
                <h2 className="font-display text-2xl inline-flex items-center gap-2">
                  <Shield size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
                  <span>Active Security Safeguards</span>
                </h2>
                <p className="text-xs ink-muted mt-0.5">
                  Real-time server protections guarding sessions, admin actions, checkouts, and forms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRevokeOpen(true)}
                className="btn-danger"
              >
                <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Revoke All Active Sessions</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {(securityState.controls || []).map((ctrl) => (
                <div key={ctrl.id} className="p-4 border hairline-rule rounded-[var(--radius)] flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm">{ctrl.label}</p>
                    <p className="text-xs ink-muted mt-1">{ctrl.detail}</p>
                  </div>
                  <span className="catalogue-badge-green shrink-0">Active</span>
                </div>
              ))}
            </div>
          </section>

          <section className="paper-box p-6 space-y-3">
            <h3 className="font-display text-xl inline-flex items-center gap-2">
              <AlertTriangle size={18} strokeWidth={1.5} className="text-[var(--color-danger)]" aria-hidden="true" />
              <span>Security Events &amp; Lockouts</span>
            </h3>
            {securityState.securityEvents?.length ? (
              <div className="divide-y hairline-rule">
                {securityState.securityEvents.map((ev) => (
                  <div key={ev._id} className="py-3 text-sm flex flex-wrap justify-between gap-2">
                    <div>
                      <strong className="ink-oxblood">{ev.action}</strong>
                      <p className="ink-soft text-xs mt-0.5">{ev.summary}</p>
                    </div>
                    <span className="text-xs ink-muted">{new Date(ev.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm ink-muted">No failed login or lockout security incidents recorded.</p>
            )}
          </section>
        </div>
      )}

      {tab === 'payments' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Pending COD and bank transfer payments</h2>
          {data.length ? (
            data.map((o) => (
              <div key={o._id} className="flex flex-wrap items-center justify-between gap-3 border-t hairline-rule py-4">
                <div>
                  <strong className="font-medium">{o.orderNumber}</strong>
                  <p className="text-sm">
                    {o.user?.name || o.guestInfo?.name || 'Guest'} · Rs. {Number(o.totalPrice).toLocaleString()}
                  </p>
                  <p className="text-xs capitalize ink-muted">
                    {o.paymentMethod.replace('_', ' ')} · {o.orderStatus}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    if (o.paymentMethod === 'cod' && o.orderStatus !== 'delivered') {
                      toast.error('COD can only be verified after delivery.');
                      return;
                    }
                    setVerifyTarget(o);
                    setVerifyReference('');
                  }}
                >
                  Verify received payment
                </button>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No pending COD or bank transfer payments.</p>
          )}
          <p className="mt-4 text-xs ink-muted">
            Only verify after confirming receipt. Online wallet payments require verified provider webhooks and cannot be manually marked paid.
          </p>
        </div>
      )}

      {tab === 'inventory/movements' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Inventory movement history</h2>
          {data.length ? (
            data.map((m) => (
              <div key={m._id} className="flex flex-wrap justify-between gap-3 border-t hairline-rule py-3 text-sm">
                <div>
                  <strong>
                    {m.product?.name || 'Deleted product'}
                    {m.variantSku ? ` · ${m.variantSku}` : ''}
                  </strong>
                  <p className="ink-soft">{m.reason}</p>
                  <p className="text-xs ink-muted">
                    {m.actor?.name || 'Guest checkout'} · {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <strong className={m.change < 0 ? 'ink-oxblood' : 'ink-green'}>
                    {m.change > 0 ? `+${m.change}` : m.change}
                  </strong>
                  <p className="text-xs ink-muted">
                    {m.before} → {m.after}
                  </p>
                </div>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No stock movements recorded yet.</p>
          )}
        </div>
      )}

      {tab === 'restock-alerts' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Kiln batch restock waitlist</h2>
          {data.length ? (
            data.map((a) => (
              <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 border-t hairline-rule py-3 text-sm">
                <div>
                  <strong>{a.product?.name || a.productName || 'Plate'}</strong>
                  {a.variantSku && <span className="text-xs ink-muted ml-2">({a.variantSku})</span>}
                  <p className="ink-soft mt-0.5">
                    {a.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}: {a.contact}
                  </p>
                  <p className="text-xs ink-muted">
                    Requested {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={a.status === 'notified' ? 'catalogue-badge-green' : 'catalogue-badge-brass'}>
                    {a.status}
                  </span>
                  {a.status !== 'notified' && (
                    <button
                      type="button"
                      onClick={() => markRestockNotified(a._id)}
                      className="btn-secondary px-3 py-1.5 min-h-[34px]"
                    >
                      Mark notified
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No restock waitlist requests recorded.</p>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Review moderation</h2>
          {data.length ? (
            data.map((r) => (
              <div key={r._id} className="border-t hairline-rule py-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <strong className="inline-flex items-center gap-2 flex-wrap">
                      <span>{r.product?.name || 'Product'}</span>
                      <span className="inline-flex items-center gap-0.5 text-[var(--color-accent-text)]" aria-label={`${r.rating} stars`}>
                        {Array.from({ length: Number(r.rating || 0) }).map((_, i) => (
                          <Star key={i} size={13} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                        ))}
                      </span>
                    </strong>
                    <p className="text-xs ink-muted">
                      {r.user?.name} · {r.user?.email}
                    </p>
                    <p className="mt-2 text-sm font-medium">{r.title}</p>
                    <p className="text-sm ink-soft">{r.body}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="catalogue-badge-ink">{r.status}</span>
                    {['approved', 'rejected', 'hidden'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => moderate(r._id, s)}
                        className="chip px-3 py-1 min-h-[34px]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No reviews to moderate.</p>
          )}
        </div>
      )}

      {tab === 'tickets' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Customer support tickets</h2>
          {data.length ? (
            data.map((t) => (
              <div key={t._id} className="border-t hairline-rule py-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <strong>{t.subject}</strong>
                    <p className="text-xs ink-muted">
                      {t.user?.name} · {t.user?.email} · {t.category}
                    </p>
                    {t.messages?.map((m, i) => (
                      <p key={i} className="mt-2 text-sm">
                        <b>{m.authorRole}:</b> {m.body}
                      </p>
                    ))}
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="catalogue-badge-brass">{t.status.replace('_', ' ')}</span>
                    <select
                      className="px-2.5 py-1.5 text-xs"
                      value={t.status}
                      onChange={(e) => ticketUpdate(t._id, e.target.value)}
                    >
                      {['open', 'in_progress', 'resolved', 'closed'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No support tickets.</p>
          )}
        </div>
      )}

      {tab === 'customizations' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Personalized requests</h2>
          {data.length ? (
            data.map((c) => (
              <div key={c._id} className="flex flex-wrap justify-between gap-3 border-t hairline-rule py-4">
                <div>
                  <strong>
                    {c.kind} · {c.user?.name}
                  </strong>
                  <p className="text-sm ink-soft">{c.description}</p>
                  <p className="text-xs ink-muted">
                    {c.user?.email}
                    {c.budget ? ` · Budget Rs. ${c.budget}` : ''}
                  </p>
                </div>
                <select
                  className="h-fit px-3 py-2 text-sm"
                  value={c.status}
                  onChange={(e) => customUpdate(c._id, e.target.value)}
                >
                  {['submitted', 'reviewing', 'quoted', 'accepted', 'declined', 'completed'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No personalized requests.</p>
          )}
        </div>
      )}

      {tab === 'content' && (
        <>
          <form onSubmit={saveContent} className="paper-box p-5">
            <h2 className="mb-3 font-display text-2xl">Storefront content block</h2>
            <p className="mb-3 text-xs ink-muted">
              Use stable keys such as homepage-announcement, footer-policies, or homepage-banner.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                className="px-3 py-2.5 text-sm"
                placeholder="Content key"
                value={content.key}
                onChange={(e) => setContent({ ...content, key: e.target.value })}
                required
              />
              <input
                className="px-3 py-2.5 text-sm"
                placeholder="Title"
                value={content.title}
                onChange={(e) => setContent({ ...content, title: e.target.value })}
              />
            </div>
            <textarea
              className="mt-3 w-full px-3 py-2.5 text-sm"
              rows="4"
              placeholder="Body text"
              value={content.body}
              onChange={(e) => setContent({ ...content, body: e.target.value })}
            />
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={content.isPublished}
                onChange={(e) => setContent({ ...content, isPublished: e.target.checked })}
              />
              Published publicly
            </label>
            <button type="submit" className="btn-primary mt-4">
              Save content
            </button>
          </form>

          <div className="paper-box p-5">
            {data.map((c) => (
              <div key={c._id} className="border-t hairline-rule py-3 first:border-t-0">
                <strong>{c.key}</strong>
                <p className="text-sm ink-soft">
                  {c.title} · {c.isPublished ? 'Published' : 'Draft'}
                </p>
                <button
                  type="button"
                  className="mt-1 text-xs underline"
                  onClick={() =>
                    setContent({
                      key: c.key,
                      title: c.title || '',
                      body: c.body || '',
                      isPublished: c.isPublished,
                      sortOrder: c.sortOrder || 0,
                    })
                  }
                >
                  Edit this block
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'analytics' && (
        <div className="paper-box p-5">
          <h2 className="mb-4 font-display text-2xl">Sales analytics</h2>
          {summary ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border hairline-rule rounded-[var(--radius)] p-4">
                <p className="text-xs font-medium ink-muted">Paid revenue</p>
                <p className="mt-1 font-display text-2xl">Rs. {Number(summary.revenue).toLocaleString()}</p>
              </div>
              <div className="border hairline-rule rounded-[var(--radius)] p-4">
                <p className="text-xs font-medium ink-muted">Orders in range</p>
                <p className="mt-1 font-display text-2xl">{summary.orders}</p>
              </div>
              <div className="border hairline-rule rounded-[var(--radius)] p-4">
                <p className="text-xs font-medium ink-muted">Paid orders</p>
                <p className="mt-1 font-display text-2xl">{summary.paidOrders}</p>
              </div>
              <div className="border hairline-rule rounded-[var(--radius)] p-4">
                <p className="text-xs font-medium ink-muted">Average order value</p>
                <p className="mt-1 font-display text-2xl">
                  Rs. {Math.round(summary.averageOrderValue).toLocaleString()}
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-4 mt-2">
                <h3 className="mb-2 text-xs font-medium ink-muted">Best sellers</h3>
                {summary.topProducts?.length ? (
                  summary.topProducts.map((p) => (
                    <div key={p._id} className="flex justify-between border-t hairline-rule py-2 text-sm">
                      <span>{p.name}</span>
                      <span>
                        {p.units} units · Rs. {p.revenue.toLocaleString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm ink-muted">No paid sales in this period.</p>
                )}
              </div>
            </div>
          ) : (
            !loading && <p className="text-sm ink-muted">No analytics data available.</p>
          )}
          <button type="button" onClick={exportCSV} className="btn-secondary mt-5">
            Export orders CSV
          </button>
        </div>
      )}

      {tab === 'staff' && (
        <>
          <form onSubmit={createStaff} className="paper-box p-5">
            <h2 className="mb-3 font-display text-2xl">Create staff account</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <input
                className="px-3 py-2.5 text-sm"
                placeholder="Full name"
                required
                value={staff.name}
                onChange={(e) => setStaff({ ...staff, name: e.target.value })}
              />
              <input
                className="px-3 py-2.5 text-sm"
                type="email"
                placeholder="Email"
                required
                value={staff.email}
                onChange={(e) => setStaff({ ...staff, email: e.target.value })}
              />
              <input
                className="px-3 py-2.5 text-sm"
                type="password"
                minLength={12}
                placeholder="Temporary password (12+ chars)"
                required
                value={staff.password}
                onChange={(e) => setStaff({ ...staff, password: e.target.value })}
              />
            </div>
            <p className="mb-2 mt-4 text-xs font-medium ink-muted">Least-privilege permissions</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {PERMISSIONS.map((p) => (
                <label key={p} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={staff.permissions.includes(p)}
                    onChange={(e) =>
                      setStaff({
                        ...staff,
                        permissions: e.target.checked
                          ? [...staff.permissions, p]
                          : staff.permissions.filter((x) => x !== p),
                      })
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
            <button type="submit" className="btn-primary mt-4">
              Create staff account
            </button>
          </form>

          <div className="paper-box p-5">
            <h2 className="mb-3 font-display text-2xl">Staff accounts</h2>
            {data.map((u) => (
              <div key={u._id} className="flex flex-wrap justify-between gap-3 border-t hairline-rule py-3 text-sm">
                <div>
                  <strong>{u.name}</strong>
                  <p className="ink-soft">{u.email}</p>
                  <p className="text-xs ink-muted">{u.permissions?.join(', ')}</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary h-fit"
                  onClick={async () => {
                    try {
                      await api.put(`/admin/ops/staff/${u._id}`, { isActive: !u.isActive });
                      load();
                    } catch (e) {
                      toast.error(e.userMessage || 'Update failed');
                    }
                  }}
                >
                  {u.isActive ? 'Deactivate' : 'Reactivate'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'audit-logs' && (
        <div className="paper-box p-5">
          <h2 className="mb-3 font-display text-2xl">Audit log</h2>
          {data.length ? (
            data.map((a) => (
              <div key={a._id} className="border-t hairline-rule py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{a.action}</strong>
                  <span className="text-xs ink-muted">{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                <p className="ink-soft">{a.summary}</p>
                <p className="text-xs ink-muted">
                  {a.actor?.name || 'System'} · {a.resourceType} · {a.resourceId || '—'}
                </p>
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No audit records yet.</p>
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="paper-box p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="font-display text-2xl">Admin notifications</h2>
            {data.some((n) => !n.isRead) && (
              <button type="button" onClick={markAllNotificationsRead} className="btn-secondary py-1.5 px-4 min-h-[34px]">
                Mark all read
              </button>
            )}
          </div>
          {data.length ? (
            data.map((n) => (
              <div
                key={n._id}
                className={`border-t hairline-rule py-3 flex flex-wrap items-center justify-between gap-3 ${
                  !n.isRead ? 'bg-[var(--color-surface-subtle)] px-3 -mx-3 rounded-[var(--radius)]' : ''
                }`}
              >
                <div>
                  <strong className="font-medium">{n.title}</strong>
                  <p className="text-sm ink-soft">{n.message}</p>
                  <p className="text-xs ink-muted">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {!n.isRead ? (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n._id)}
                    className="btn-secondary py-1 px-3 min-h-[32px] text-xs"
                  >
                    Mark read
                  </button>
                ) : (
                  <span className="catalogue-badge-ink text-[10px]">Read</span>
                )}
              </div>
            ))
          ) : (
            !loading && <p className="text-sm ink-muted">No notifications.</p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteCouponTarget)}
        title={`Delete coupon ${deleteCouponTarget?.code || ''}?`}
        message="This promotion code will be permanently removed."
        confirmLabel="Delete coupon"
        danger
        onCancel={() => setDeleteCouponTarget(null)}
        onConfirm={confirmDeleteCoupon}
      />

      <ConfirmDialog
        open={confirmRevokeOpen}
        title="Revoke all active sessions?"
        message="Every signed-in administrator and customer token will be invalidated immediately, and you will need to sign back in."
        confirmLabel={revoking ? 'Revoking…' : 'Revoke all sessions'}
        danger
        onCancel={() => setConfirmRevokeOpen(false)}
        onConfirm={handleRevokeAllSessions}
      />

      {verifyTarget && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Verify received payment">
          <form onSubmit={submitVerifyPayment} className="admin-modal max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b hairline-rule pb-3">
              <h2 className="font-display text-2xl">Verify {verifyTarget.orderNumber}</h2>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="atelier-action-btn"
              >
                Close
              </button>
            </div>
            <p className="text-sm ink-soft">
              Confirm receipt of Rs. {Number(verifyTarget.totalPrice || 0).toLocaleString()} via{' '}
              <span className="capitalize">{String(verifyTarget.paymentMethod || '').replace('_', ' ')}</span>.
            </p>
            {verifyTarget.paymentMethod === 'bank_transfer' && (
              <div>
                <label htmlFor="verify-ref-input" className="block text-xs font-medium ink-soft mb-1.5">
                  Verified Bank Transfer Reference *
                </label>
                <input
                  id="verify-ref-input"
                  required
                  value={verifyReference}
                  onChange={(e) => setVerifyReference(e.target.value)}
                  placeholder="e.g. IBFT-908214"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setVerifyTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Confirm receipt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
