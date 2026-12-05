import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';

const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export default function AdminOrders() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/orders/all', {
        params: {
          page,
          limit: 20,
          q: q || undefined,
          orderStatus: status || undefined,
          paymentStatus: paymentStatus || undefined,
        },
      });
      setItems(data.items || []);
      setPages(data.pages || 1);
    } catch (e) {
      setError(e.userMessage || 'Could not load orders. Check your permissions or connection.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, q, status, paymentStatus]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (o, orderStatus) => {
    if (orderStatus === 'cancelled' && !confirm(`Cancel order ${o.orderNumber} and restore its inventory?`)) {
      load();
      return;
    }
    try {
      await api.put(`/orders/${o._id}/status`, { orderStatus });
      toast.success('Order status updated.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update order status.');
      load();
    }
  };

  const handleRefund = async (o) => {
    const reason = prompt(`Enter reason for refunding order ${o.orderNumber}:`);
    if (!reason) return;
    const restock = confirm('Restock the refunded items into inventory?');
    try {
      await api.post(`/orders/${o._id}/refund`, { reason, restock });
      toast.success('Order refunded.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not process refund.');
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display">Orders</h1>
          <p className="mt-1 text-sm ink-muted">Search and manage real customer and guest orders.</p>
        </div>
        <button type="button" onClick={load} className="btn-outline">
          Refresh
        </button>
      </div>

      <div className="paper-box mb-5 grid gap-3 p-4 md:grid-cols-4">
        <input
          aria-label="Search order number"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search order number"
          className="px-3 py-2 text-sm"
        />
        <select
          aria-label="Order status filter"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm"
        >
          <option value="">All order statuses</option>
          {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Payment status filter"
          value={paymentStatus}
          onChange={(e) => {
            setPaymentStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm"
        >
          <option value="">All payment statuses</option>
          {['pending', 'paid', 'failed', 'refunded'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <div className="flex items-center text-sm ink-muted">
          Page {page} of {pages}
        </div>
      </div>

      {error && (
        <div role="alert" className="catalogue-alert-error mb-4 text-sm">
          {error}{' '}
          <button type="button" onClick={load} className="ml-2 underline">
            Retry
          </button>
        </div>
      )}
      {loading && <p className="mb-4 text-sm ink-muted">Loading orders…</p>}

      <div className="space-y-3">
        {items.map((o) => (
          <div key={o._id} className="paper-box flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-[220px] flex-1">
              <p className="font-display text-xl">{o.orderNumber}</p>
              <p className="text-sm ink-soft">
                {o.user?.name || o.guestInfo?.name} · {o.user?.email || o.guestInfo?.email}
                {o.isGuestOrder && <span className="catalogue-badge-green ml-2">Guest</span>}
              </p>
              <p className="mt-1 text-xs capitalize ink-muted">
                {String(o.paymentMethod || '').replace('_', ' ')} · Payment {o.paymentStatus} · {new Date(o.createdAt).toLocaleDateString()}
                {o.returnRequested && (
                  <span className="ml-2 font-medium ink-oxblood">
                    · Return Requested: {o.returnReason}
                  </span>
                )}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {o.items?.map((it, i) => (
                  <span key={i} className="paper-box px-2 py-0.5 text-xs">
                    {it.name}
                    {it.variantSku ? ` (${it.variantSku})` : ''} × {it.quantity}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <p className="font-medium ink-brass">
                Rs. {Number(o.totalPrice).toLocaleString()}
              </p>
              {o.paymentStatus === 'paid' && (
                <button type="button" onClick={() => handleRefund(o)} className="btn-outline ink-oxblood">
                  Refund
                </button>
              )}
              <select
                aria-label={`Update status for ${o.orderNumber}`}
                value={o.orderStatus}
                onChange={(e) => updateStatus(o, e.target.value)}
                disabled={['cancelled', 'returned'].includes(o.orderStatus)}
                className="px-3 py-2 text-sm capitalize"
              >
                {[o.orderStatus, ...(TRANSITIONS[o.orderStatus] || [])].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        ))}
        {!loading && !error && !items.length && (
          <div className="paper-box p-8 text-center text-sm ink-muted">
            No orders match these filters.
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className="btn-outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <button type="button" className="btn-outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
