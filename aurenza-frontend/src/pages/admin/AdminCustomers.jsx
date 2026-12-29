import { useCallback, useEffect, useState } from 'react';
import { Eye, Mail, RefreshCw, Tag, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const CTA_PRESETS = [
  { label: 'All Collections (/collections)', value: '/collections' },
  { label: 'Bridal Suites (/combos)', value: '/combos' },
  { label: 'Custom Gift Box (/build-your-bundle)', value: '/build-your-bundle' },
  { label: 'Virtual Try-On (/try-on)', value: '/try-on' },
];

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [subscriberTotal, setSubscriberTotal] = useState(0);
  const [broadcast, setBroadcast] = useState({
    subject: '',
    headline: '',
    message: '',
    couponCode: '',
    ctaLabel: 'Shop Curated Pieces',
    ctaUrl: '/collections',
    offerBadge: 'PRIVATE ATELIER OFFER',
    audience: 'all',
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [removeSubTarget, setRemoveSubTarget] = useState(null);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [custRes, nlRes] = await Promise.allSettled([
        api.get('/admin/customers', { params: { page, limit: 20, q: q || undefined } }),
        api.get('/admin/ops/newsletter', { params: { limit: 100 } }),
      ]);
      if (custRes.status === 'fulfilled') {
        setCustomers(custRes.value.data.items || []);
        setPages(custRes.value.data.pages || 1);
      } else {
        throw custRes.reason;
      }
      if (nlRes.status === 'fulfilled') {
        setSubscribers(nlRes.value.data.items || []);
        setSubscriberTotal(nlRes.value.data.total ?? (nlRes.value.data.items || []).length);
      }
    } catch (e) {
      setError(e.userMessage || 'Could not load customers.');
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmToggleStatus = async () => {
    if (!toggleTarget) return;
    try {
      await api.put(`/admin/customers/${toggleTarget._id}/toggle`);
      toast.success('Customer status updated.');
      setToggleTarget(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update customer.');
      setToggleTarget(null);
    }
  };

  const confirmRemoveSubscriber = async () => {
    if (!removeSubTarget) return;
    try {
      await api.delete(`/admin/ops/newsletter/${removeSubTarget._id}`);
      toast.success(`Removed ${removeSubTarget.email}`);
      setRemoveSubTarget(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not remove subscriber.');
      setRemoveSubTarget(null);
    }
  };

  const handleBroadcastSubmit = (e) => {
    e.preventDefault();
    setConfirmBroadcastOpen(true);
  };

  const executeBroadcast = async () => {
    setSendingBroadcast(true);
    try {
      const { data } = await api.post('/admin/broadcast', {
        ...broadcast,
        couponCode: broadcast.couponCode.trim().toUpperCase(),
      });
      toast.success(data.message);
      setBroadcast({
        subject: '',
        headline: '',
        message: '',
        couponCode: '',
        ctaLabel: 'Shop Curated Pieces',
        ctaUrl: '/collections',
        offerBadge: 'PRIVATE ATELIER OFFER',
        audience: 'all',
      });
      setPreviewOpen(false);
      setConfirmBroadcastOpen(false);
    } catch (err) {
      toast.error(err.userMessage || 'Broadcast failed. Check email configuration.');
      setConfirmBroadcastOpen(false);
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium ink-muted inline-flex items-center gap-1.5">
            <Users size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Clients &amp; Campaigns</span>
          </p>
          <h1 className="text-3xl font-display mt-1">Customers, Offers &amp; Aura Circle</h1>
        </div>
        <button type="button" onClick={load} className="btn-secondary">
          <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Offer Campaign Composer */}
      <form onSubmit={handleBroadcastSubmit} className="paper-box p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-2xl inline-flex items-center gap-2">
              <Mail size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
              <span>Offer Campaign &amp; Client Notification Composer</span>
            </p>
            <p className="text-xs ink-muted mt-0.5">
              Dispatches branded AURENZA HTML offer emails AND sends instant in-app customer notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="btn-secondary py-1.5 px-4 min-h-[36px]"
          >
            <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{previewOpen ? 'Hide Preview' : 'Preview Card'}</span>
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bc-subject" className="block text-xs font-medium ink-soft mb-1.5">Email Subject *</label>
            <input
              id="bc-subject"
              maxLength={160}
              placeholder="Eid Preview: Complimentary Rs. 1,500 Offer"
              required
              value={broadcast.subject}
              onChange={(e) => setBroadcast({ ...broadcast, subject: e.target.value })}
              className="w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="bc-headline" className="block text-xs font-medium ink-soft mb-1.5">Email Headline</label>
            <input
              id="bc-headline"
              maxLength={160}
              placeholder="Private Festive Collection Preview"
              value={broadcast.headline}
              onChange={(e) => setBroadcast({ ...broadcast, headline: e.target.value })}
              className="w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="bc-coupon" className="block text-xs font-medium ink-soft mb-1.5">Coupon Code (Optional)</label>
            <input
              id="bc-coupon"
              maxLength={40}
              placeholder="AURENZA15"
              value={broadcast.couponCode}
              onChange={(e) => setBroadcast({ ...broadcast, couponCode: e.target.value.toUpperCase() })}
              className="w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="bc-audience" className="block text-xs font-medium ink-soft mb-1.5">Target Audience</label>
            <select
              id="bc-audience"
              value={broadcast.audience}
              onChange={(e) => setBroadcast({ ...broadcast, audience: e.target.value })}
              className="w-full px-4 py-2.5 text-sm"
            >
              <option value="all">All Registered + Aura Circle Subscribers ({subscribers.length} Circle)</option>
              <option value="customers">Registered Account Customers Only</option>
              <option value="newsletter">Aura Circle Newsletter Subscribers Only ({subscribers.length})</option>
            </select>
          </div>
          <div>
            <label htmlFor="bc-cta-label" className="block text-xs font-medium ink-soft mb-1.5">CTA Button Label</label>
            <input
              id="bc-cta-label"
              maxLength={60}
              value={broadcast.ctaLabel}
              onChange={(e) => setBroadcast({ ...broadcast, ctaLabel: e.target.value })}
              className="w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="bc-cta-url" className="block text-xs font-medium ink-soft mb-1.5">CTA Destination</label>
            <select
              id="bc-cta-url"
              value={broadcast.ctaUrl}
              onChange={(e) => setBroadcast({ ...broadcast, ctaUrl: e.target.value })}
              className="w-full px-4 py-2.5 text-sm"
            >
              {CTA_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="bc-message" className="block text-xs font-medium ink-soft mb-1.5">Campaign Message *</label>
          <textarea
            id="bc-message"
            maxLength={10000}
            rows={4}
            placeholder="Share new batch arrivals, seasonal PKR privilege codes, or bridal suite invitations…"
            required
            value={broadcast.message}
            onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
            className="w-full px-4 py-2.5 text-sm"
          />
        </div>

        {previewOpen && (
          <div className="p-5 border hairline-rule rounded-[var(--radius)] bg-[var(--color-surface-subtle)] space-y-3">
            <p className="text-xs text-[var(--color-accent-text)] font-semibold">
              {broadcast.offerBadge || 'Private Atelier Offer'}
            </p>
            <h3 className="font-display text-2xl text-[var(--color-primary-text)]">
              {broadcast.headline || broadcast.subject || 'AURENZA Private Offer'}
            </h3>
            <p className="text-sm text-[var(--color-ink)] whitespace-pre-line">
              {broadcast.message || 'Your message preview will appear here.'}
            </p>
            {broadcast.couponCode && (
              <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius)] border border-dashed border-[var(--color-accent)] bg-[var(--color-bg)] text-xs font-semibold">
                <Tag size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>CODE: {broadcast.couponCode}</span>
              </div>
            )}
            <div>
              <span className="btn-primary pointer-events-none">{broadcast.ctaLabel || 'Shop Curated Pieces'}</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t hairline-rule">
          <span className="text-xs ink-muted">
            All dispatches are also logged under Operations → Email Outbox.
          </span>
          <button type="submit" disabled={sendingBroadcast} className="btn-primary">
            <Mail size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{sendingBroadcast ? 'Sending…' : 'Dispatch Offer Broadcast'}</span>
          </button>
        </div>
      </form>

      {/* Aura Circle Newsletter Directory */}
      <section className="paper-box p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl inline-flex items-center gap-2">
              <Mail size={20} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
              <span>Aura Circle Newsletter Subscribers ({subscriberTotal})</span>
            </h2>
            <p className="text-xs ink-muted mt-0.5">
              Emails collected via footer signup &amp; guest orders—automatically included in broadcasts.
            </p>
          </div>
        </div>
        {subscribers.length === 0 ? (
          <p className="text-sm ink-muted">No Aura Circle signups yet.</p>
        ) : (
          <div className="divide-y hairline-rule max-h-72 overflow-y-auto">
            {subscribers.map((sub) => (
              <div key={sub._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <strong className="font-medium">{sub.email}</strong>
                  <p className="text-xs ink-muted">
                    Source: {sub.source || 'footer'} · Joined {new Date(sub.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoveSubTarget(sub)}
                  className="text-xs ink-oxblood underline bg-transparent border-0 cursor-pointer"
                >
                  Unsubscribe
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Registered Account Customers */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Registered Customer Accounts</h2>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or email"
            className="w-full max-w-sm px-4 py-2.5 text-sm"
          />
        </div>

        {error && (
          <div role="alert" className="catalogue-alert-error text-sm">
            {error}{' '}
            <button type="button" className="ml-2 underline" onClick={load}>
              Retry
            </button>
          </div>
        )}
        {loading && <p className="text-sm ink-muted">Loading customers…</p>}

        <div className="space-y-3">
          {customers.map((c) => (
            <div key={c._id} className="paper-box flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-display text-lg">{c.name}</p>
                <p className="text-sm ink-muted">
                  {c.email} · {c.phone || 'No phone provided'}
                </p>
                <p className={`text-xs ${c.isActive ? 'ink-green' : 'ink-oxblood'}`}>
                  {c.isActive ? 'Active' : 'Deactivated'} · Joined{' '}
                  {new Date(c.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button type="button" onClick={() => setToggleTarget(c)} className="btn-secondary">
                {c.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
          {!loading && !error && !customers.length && (
            <div className="paper-box p-8 text-center text-sm ink-muted">
              No registered customers match this search yet.
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            className="btn-secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span className="self-center text-sm">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={page >= pages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={`${toggleTarget?.isActive ? 'Deactivate' : 'Reactivate'} ${toggleTarget?.name || ''}?`}
        message={
          toggleTarget?.isActive
            ? 'This customer will not be able to sign in while their account is deactivated.'
            : 'This will restore sign-in access for the customer account.'
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        danger={Boolean(toggleTarget?.isActive)}
        onCancel={() => setToggleTarget(null)}
        onConfirm={confirmToggleStatus}
      />

      <ConfirmDialog
        open={Boolean(removeSubTarget)}
        title={`Unsubscribe ${removeSubTarget?.email || ''}?`}
        message="This email will be removed from the Aura Circle dispatch list."
        confirmLabel="Remove"
        danger
        onCancel={() => setRemoveSubTarget(null)}
        onConfirm={confirmRemoveSubscriber}
      />

      <ConfirmDialog
        open={confirmBroadcastOpen}
        title="Dispatch offer broadcast?"
        message={`Send “${broadcast.subject}” via email and customer in-app notifications now?`}
        confirmLabel="Dispatch now"
        onCancel={() => setConfirmBroadcastOpen(false)}
        onConfirm={executeBroadcast}
      />
    </div>
  );
}
