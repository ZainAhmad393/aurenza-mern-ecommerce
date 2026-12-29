import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Gift,
  Lock,
  Mail,
  MessageCircle,
  Package,
  Printer,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

const COURIER_PRESETS = ['TCS Express', 'Leopards Courier', 'PostEx', 'Trax Logistics'];

export default function AdminOrders() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // In-app modals (no browser confirm/prompt)
  const [cancelTarget, setCancelTarget] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundRestock, setRefundRestock] = useState(true);
  const [inspectOrder, setInspectOrder] = useState(null);
  const [dispatchForm, setDispatchForm] = useState({
    orderStatus: 'pending',
    courier: '',
    trackingNumber: '',
  });
  const [savingDispatch, setSavingDispatch] = useState(false);
  const [paymentRef, setPaymentRef] = useState('');
  const [verifyingPayment, setVerifyingPayment] = useState(false);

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

  const openInspect = (order) => {
    setInspectOrder(order);
    setPaymentRef(order.paymentReference || '');
    setDispatchForm({
      orderStatus: order.orderStatus || 'pending',
      courier: order.courier || '',
      trackingNumber: order.trackingNumber || '',
    });
  };

  const handleStatusChange = async (order, nextStatus, confirmationChannel = undefined) => {
    if (nextStatus === 'cancelled') {
      setCancelTarget(order);
      return;
    }
    try {
      const payload = { orderStatus: nextStatus };
      if (confirmationChannel) payload.confirmationChannel = confirmationChannel;
      const { data } = await api.put(`/orders/${order._id}/status`, payload);
      toast.success(
        nextStatus === 'confirmed'
          ? `Order ${order.orderNumber} confirmed (${confirmationChannel === 'whatsapp' ? 'WhatsApp' : 'Manual'}).`
          : 'Order status updated.'
      );
      if (inspectOrder?._id === order._id && data) setInspectOrder(data);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update order status.');
      load();
    }
  };

  const getCustomerWhatsappUrl = (order) => {
    const raw = order?.shippingAddress?.phone || order?.guestInfo?.phone || '';
    let digits = String(raw).replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('03') && digits.length === 11) digits = `92${digits.slice(1)}`;
    const name = order.shippingAddress?.fullName || order.user?.name || order.guestInfo?.name || 'Client';
    return `https://wa.me/${digits}?text=${encodeURIComponent(
      `Assalam-o-Alaikum ${name}, your AURENZA order ${order.orderNumber} (Rs. ${Number(
        order.totalPrice || 0
      ).toLocaleString('en-PK')}) is awaiting confirmation. Please reply CONFIRM to proceed with dispatch.`
    )}`;
  };

  const confirmCancelOrder = async () => {
    if (!cancelTarget) return;
    try {
      await api.put(`/orders/${cancelTarget._id}/status`, { orderStatus: 'cancelled' });
      toast.success(`Order ${cancelTarget.orderNumber} cancelled and stock restored.`);
      setCancelTarget(null);
      if (inspectOrder?._id === cancelTarget._id) setInspectOrder(null);
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not cancel order.');
      setCancelTarget(null);
      load();
    }
  };

  const submitDispatchUpdate = async (e) => {
    e.preventDefault();
    if (!inspectOrder) return;
    if (dispatchForm.orderStatus === 'cancelled') {
      setCancelTarget(inspectOrder);
      return;
    }
    setSavingDispatch(true);
    try {
      const { data } = await api.put(`/orders/${inspectOrder._id}/status`, {
        orderStatus: dispatchForm.orderStatus,
        courier: dispatchForm.courier.trim(),
        trackingNumber: dispatchForm.trackingNumber.trim(),
      });
      setInspectOrder(data);
      toast.success('Dispatch and status saved.');
      load();
    } catch (e2) {
      toast.error(e2.userMessage || 'Could not save dispatch details.');
    } finally {
      setSavingDispatch(false);
    }
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    if (!refundReason.trim()) {
      toast.error('Please enter a refund reason.');
      return;
    }
    try {
      await api.post(`/orders/${refundTarget._id}/refund`, {
        reason: refundReason.trim(),
        restock: refundRestock,
      });
      toast.success(`Order ${refundTarget.orderNumber} refunded.`);
      setRefundTarget(null);
      setRefundReason('');
      load();
    } catch (err) {
      toast.error(err.userMessage || 'Could not process refund.');
    }
  };

  const handleVerifyPayment = async () => {
    if (!inspectOrder) return;
    if (inspectOrder.paymentMethod === 'bank_transfer' && paymentRef.trim().length < 3) {
      toast.error('Enter the bank transfer reference (at least 3 characters).');
      return;
    }
    setVerifyingPayment(true);
    try {
      const { data } = await api.post(`/admin/ops/payments/${inspectOrder._id}/verify`, {
        reference: paymentRef.trim() || undefined,
      });
      setInspectOrder(data.order || { ...inspectOrder, paymentStatus: 'paid', paymentReference: paymentRef.trim() });
      toast.success('Payment verified cleanly.');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || err.userMessage || 'Could not verify payment.');
    } finally {
      setVerifyingPayment(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-3xl font-display inline-flex items-center gap-2.5">
            <Package size={24} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
            <span>Orders</span>
          </h1>
          <p className="mt-1 text-sm ink-muted">
            Inspect parcels, record courier waybills, and print workshop packing slips.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-secondary">
          <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="paper-box mb-5 grid gap-3 p-4 md:grid-cols-4 no-print">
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
        <div role="alert" className="catalogue-alert-error mb-4 text-sm no-print">
          {error}{' '}
          <button type="button" onClick={load} className="ml-2 underline">
            Retry
          </button>
        </div>
      )}
      {loading && <p className="mb-4 text-sm ink-muted no-print">Loading orders…</p>}

      <div className="space-y-3 no-print">
        {items.map((o) => (
          <div key={o._id} className="paper-box flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-[220px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-xl">{o.orderNumber}</p>
                {o.isGuestOrder && <span className="catalogue-badge-green">Guest</span>}
                {o.orderStatus === 'pending' && (
                  <span className="catalogue-badge-brass">
                    <Clock size={12} strokeWidth={1.5} aria-hidden="true" />
                    <span>Awaiting Confirmation</span>
                  </span>
                )}
                {o.orderStatus !== 'pending' && o.confirmationChannel && o.confirmationChannel !== 'none' && (
                  <span className="catalogue-badge-green">
                    {o.confirmationChannel === 'whatsapp' ? (
                      <>
                        <MessageCircle size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>WhatsApp Confirmed</span>
                      </>
                    ) : o.confirmationChannel === 'email_button' ? (
                      <>
                        <Mail size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>Email Confirmed</span>
                      </>
                    ) : o.confirmationChannel === 'customer_account' ? (
                      <>
                        <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>Account Confirmed</span>
                      </>
                    ) : (
                      <>
                        <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>Studio Confirmed</span>
                      </>
                    )}
                  </span>
                )}
                {o.giftPackaging === 'cedar_box' && (
                  <span className="catalogue-badge-brass">
                    <Gift size={12} strokeWidth={1.5} aria-hidden="true" />
                    <span>Cedar Box</span>
                  </span>
                )}
              </div>
              <p className="text-sm ink-soft mt-0.5">
                {o.user?.name || o.guestInfo?.name} · {o.user?.email || o.guestInfo?.email}
              </p>
              <p className="mt-1 text-xs capitalize ink-muted">
                {String(o.paymentMethod || '').replace('_', ' ')} · Payment {o.paymentStatus} ·{' '}
                {new Date(o.createdAt).toLocaleDateString()}
                {o.trackingNumber && ` · ${o.courier || 'Courier'} #${o.trackingNumber}`}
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
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="font-medium ink-brass mr-1">
                Rs. {Number(o.totalPrice).toLocaleString()}
              </p>
              {o.orderStatus === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(o, 'confirmed', 'admin_manual')}
                    className="btn-primary px-3 py-1.5 min-h-[36px] text-xs"
                  >
                    <Check size={13} strokeWidth={1.5} aria-hidden="true" />
                    <span>Confirm Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(o, 'confirmed', 'whatsapp')}
                    className="btn-secondary px-3 py-1.5 min-h-[36px] text-xs"
                  >
                    <MessageCircle size={13} strokeWidth={1.5} aria-hidden="true" />
                    <span>Mark WhatsApp Confirmed</span>
                  </button>
                </>
              )}
              {getCustomerWhatsappUrl(o) && o.orderStatus === 'pending' && (
                <a
                  href={getCustomerWhatsappUrl(o)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <MessageCircle size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Ask on WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => openInspect(o)}
                className="btn-secondary px-3 py-1.5 min-h-[36px]"
              >
                <Truck size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Inspect &amp; dispatch</span>
              </button>
              {o.paymentStatus === 'paid' && (
                <button
                  type="button"
                  onClick={() => {
                    setRefundTarget(o);
                    setRefundReason('');
                    setRefundRestock(true);
                  }}
                  className="btn-secondary ink-oxblood px-3 py-1.5 min-h-[36px]"
                >
                  Refund
                </button>
              )}
              <select
                aria-label={`Update status for ${o.orderNumber}`}
                value={o.orderStatus}
                onChange={(e) => handleStatusChange(o, e.target.value)}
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

      <div className="mt-6 flex justify-end gap-3 no-print">
        <button type="button" className="btn-secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <button type="button" className="btn-secondary" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>

      {/* Cancel Order Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel ${cancelTarget?.orderNumber || ''}?`}
        message="This will mark the order cancelled and restore its piece quantities back into bench inventory."
        confirmLabel="Cancel order"
        danger
        onCancel={() => {
          setCancelTarget(null);
          load();
        }}
        onConfirm={confirmCancelOrder}
      />

      {/* Refund Modal */}
      {refundTarget && (
        <div className="admin-modal-backdrop no-print" role="dialog" aria-modal="true" aria-label="Refund order">
          <form onSubmit={submitRefund} className="admin-modal max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b hairline-rule pb-3">
              <h2 className="font-display text-2xl">Refund {refundTarget.orderNumber}</h2>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="atelier-action-btn"
              >
                Close
              </button>
            </div>
            <p className="text-xs ink-muted">
              Order amount: Rs. {Number(refundTarget.totalPrice || 0).toLocaleString('en-PK')}
            </p>
            <div>
              <label htmlFor="refund-reason-input" className="block text-xs font-medium ink-soft mb-1.5">
                Reason for refund *
              </label>
              <textarea
                id="refund-reason-input"
                rows={3}
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="e.g. Sizing exchange declined / damaged in transit"
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={refundRestock}
                onChange={(e) => setRefundRestock(e.target.checked)}
              />
              <span>Restore pieces back into inventory</span>
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-danger">
                Confirm refund
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspect Order, Dispatch & Printable Packing Slip Modal */}
      {inspectOrder && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Inspect ${inspectOrder.orderNumber}`}>
          <div className="admin-modal max-w-2xl p-6 space-y-5 print-packing-slip">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b hairline-rule pb-4">
              <div>
                <p className="text-xs font-medium ink-muted">AURENZA Atelier · Parcel Slip</p>
                <h2 className="font-display text-3xl mt-1">{inspectOrder.orderNumber}</h2>
                <p className="text-xs ink-muted mt-1">
                  {new Date(inspectOrder.createdAt).toLocaleString()} ·{' '}
                  <span className="capitalize">{String(inspectOrder.paymentMethod || '').replace('_', ' ')}</span> ({inspectOrder.paymentStatus})
                </p>
              </div>
              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-3 py-1.5 min-h-[36px]"
                >
                  <Printer size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Print slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectOrder(null)}
                  className="btn-secondary px-3 py-1.5 min-h-[36px]"
                >
                  <X size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="paper-box p-4 space-y-1">
                <p className="text-xs font-medium ink-muted mb-1">Ship To</p>
                <p className="font-medium">{inspectOrder.shippingAddress?.fullName || inspectOrder.user?.name || inspectOrder.guestInfo?.name}</p>
                <p className="ink-soft">{inspectOrder.shippingAddress?.phone || inspectOrder.guestInfo?.phone}</p>
                <p className="ink-soft">{inspectOrder.shippingAddress?.street}</p>
                <p className="ink-soft">
                  {inspectOrder.shippingAddress?.city}
                  {inspectOrder.shippingAddress?.province ? `, ${inspectOrder.shippingAddress.province}` : ''}
                </p>
              </div>

              <div className="paper-box p-4 space-y-1">
                <p className="text-xs font-medium ink-muted mb-1">Presentation &amp; Gift Instructions</p>
                <p className="font-medium">
                  {inspectOrder.giftPackaging === 'cedar_box'
                    ? 'Lahore Cedar Gift Box'
                    : 'Unbleached Cotton Pouch'}
                </p>
                {inspectOrder.hideGiftPrice && (
                  <p className="text-xs ink-oxblood font-medium">
                    Gift mode: Omit price figures from printed parcel slip
                  </p>
                )}
                {inspectOrder.giftNote ? (
                  <p className="text-xs ink-soft italic mt-1">“{inspectOrder.giftNote}”</p>
                ) : (
                  <p className="text-xs ink-muted">No gift card note included.</p>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium ink-muted mb-2">Plates in Parcel</p>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Piece</th>
                    <th>Fit / SKU</th>
                    <th className="text-right">Qty</th>
                    {!inspectOrder.hideGiftPrice && <th className="text-right">Subtotal</th>}
                  </tr>
                </thead>
                <tbody>
                  {inspectOrder.items?.map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.name}</td>
                      <td>{it.variantSku || 'Standard'}</td>
                      <td className="text-right">{it.quantity}</td>
                      {!inspectOrder.hideGiftPrice && (
                        <td className="text-right">
                          Rs. {Number((it.price || 0) * it.quantity).toLocaleString('en-PK')}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!inspectOrder.hideGiftPrice && (
                <div className="flex justify-end pt-3 text-sm font-medium">
                  Total: Rs. {Number(inspectOrder.totalPrice || 0).toLocaleString('en-PK')}
                </div>
              )}
            </div>

            {/* Dispatch & Courier Tracking Form (hidden during print) */}
            <form onSubmit={submitDispatchUpdate} className="pt-4 border-t hairline-rule space-y-3 no-print">
              <p className="text-xs font-medium ink-muted">Courier Dispatch &amp; Status</p>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs ink-muted mb-1">Status</label>
                  <select
                    value={dispatchForm.orderStatus}
                    disabled={['cancelled', 'returned'].includes(inspectOrder.orderStatus)}
                    onChange={(e) => setDispatchForm((f) => ({ ...f, orderStatus: e.target.value }))}
                    className="w-full px-3 py-2 text-sm capitalize"
                  >
                    {[inspectOrder.orderStatus, ...(TRANSITIONS[inspectOrder.orderStatus] || [])].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs ink-muted mb-1">Courier</label>
                  <input
                    list="courier-presets"
                    value={dispatchForm.courier}
                    onChange={(e) => setDispatchForm((f) => ({ ...f, courier: e.target.value }))}
                    placeholder="e.g. TCS Express"
                    className="w-full px-3 py-2 text-sm"
                  />
                  <datalist id="courier-presets">
                    {COURIER_PRESETS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs ink-muted mb-1">Waybill / Tracking #</label>
                  <input
                    value={dispatchForm.trackingNumber}
                    onChange={(e) => setDispatchForm((f) => ({ ...f, trackingNumber: e.target.value }))}
                    placeholder="e.g. TCS-PK-774019"
                    className="w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button type="submit" disabled={savingDispatch} className="btn-primary">
                  {savingDispatch ? 'Saving…' : 'Save dispatch details'}
                </button>
              </div>
            </form>

            {/* Direct Payment Verification Workflow */}
            {inspectOrder.paymentStatus === 'pending' && inspectOrder.orderStatus !== 'cancelled' && (
              <div className="pt-4 border-t hairline-rule space-y-3 no-print">
                <p className="text-xs font-medium ink-muted inline-flex items-center gap-1.5">
                  <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>PKR Payment Verification</span>
                </p>
                {inspectOrder.paymentMethod === 'bank_transfer' ? (
                  <div className="flex flex-wrap gap-3 items-center">
                    <input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="Bank transfer reference / IBFT ID"
                      className="flex-1 min-w-[200px] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      disabled={verifyingPayment}
                      onClick={handleVerifyPayment}
                      className="btn-primary px-4 py-2 min-h-[38px]"
                    >
                      <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>{verifyingPayment ? 'Verifying…' : 'Verify Bank Transfer'}</span>
                    </button>
                  </div>
                ) : inspectOrder.paymentMethod === 'cod' ? (
                  inspectOrder.orderStatus === 'delivered' ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs ink-soft">Parcel marked delivered — confirm COD PKR settlement received.</span>
                      <button
                        type="button"
                        disabled={verifyingPayment}
                        onClick={handleVerifyPayment}
                        className="btn-primary px-4 py-2 min-h-[38px]"
                      >
                        <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>{verifyingPayment ? 'Saving…' : 'Confirm COD Paid'}</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs ink-muted">
                      COD payments can be marked Paid here once order status is updated to Delivered.
                    </p>
                  )
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
