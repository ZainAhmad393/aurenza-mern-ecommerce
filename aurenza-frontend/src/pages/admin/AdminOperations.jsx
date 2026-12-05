import { useEffect, useState } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const SECTIONS = [
  ['coupons', 'Coupons'],
  ['payments', 'Payment verification'],
  ['inventory/movements', 'Stock movement history'],
  ['restock-alerts', 'Restock alerts'],
  ['reviews', 'Reviews'],
  ['tickets', 'Support'],
  ['customizations', 'Personalized requests'],
  ['content', 'Store content'],
  ['analytics', 'Analytics & reports'],
  ['staff', 'Staff & permissions'],
  ['audit-logs', 'Audit log'],
  ['notifications', 'Notifications'],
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
  const [tab, setTab] = useState('coupons');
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
  const [deleteCouponTarget, setDeleteCouponTarget] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyReference, setVerifyReference] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'analytics') {
        const r = await api.get('/admin/ops/analytics');
        setSummary(r.data);
        setData([]);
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
      toast.success('Waitlist entry marked notified.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update restock alert.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="label-caps">Operations</p>
        <h1 className="mt-1 font-display text-3xl">Store management</h1>
        <p className="mt-1 text-sm ink-muted">
          Live API-backed operational tools. Access depends on your assigned permissions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SECTIONS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-selected={tab === id}
            className={`chip ${tab === id ? 'is-selected' : ''}`}
          >
            {label}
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
                      className="btn-outline px-3 py-1.5 min-h-[34px]"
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
                      className="text-xs uppercase tracking-[0.14em] ink-oxblood underline"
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
                  className="btn-outline"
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
                      className="btn-outline px-3 py-1.5 min-h-[34px]"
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
                    <strong>
                      {r.product?.name || 'Product'} · {'★'.repeat(r.rating)}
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
                  className="mt-1 text-xs uppercase tracking-[0.12em] underline"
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
              <div className="border hairline-rule p-4">
                <p className="label-caps">Paid revenue</p>
                <p className="mt-1 font-display text-2xl">Rs. {Number(summary.revenue).toLocaleString()}</p>
              </div>
              <div className="border hairline-rule p-4">
                <p className="label-caps">Orders in range</p>
                <p className="mt-1 font-display text-2xl">{summary.orders}</p>
              </div>
              <div className="border hairline-rule p-4">
                <p className="label-caps">Paid orders</p>
                <p className="mt-1 font-display text-2xl">{summary.paidOrders}</p>
              </div>
              <div className="border hairline-rule p-4">
                <p className="label-caps">Average order value</p>
                <p className="mt-1 font-display text-2xl">
                  Rs. {Math.round(summary.averageOrderValue).toLocaleString()}
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-4 mt-2">
                <h3 className="mb-2 label-caps">Best sellers</h3>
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
          <button type="button" onClick={exportCSV} className="btn-outline mt-5">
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
            <p className="mb-2 mt-4 label-caps">Least-privilege permissions</p>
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
                  className="btn-outline h-fit"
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
          <h2 className="mb-3 font-display text-2xl">Admin notifications</h2>
          {data.length ? (
            data.map((n) => (
              <div key={n._id} className="border-t hairline-rule py-3">
                <strong>{n.title}</strong>
                <p className="text-sm ink-soft">{n.message}</p>
                <p className="text-xs ink-muted">{new Date(n.createdAt).toLocaleString()}</p>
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
                <label htmlFor="verify-ref-input" className="block label-caps mb-1.5">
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
              <button type="button" onClick={() => setVerifyTarget(null)} className="btn-outline">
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
