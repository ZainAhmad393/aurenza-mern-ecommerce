import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCurrency } from '../context/CurrencyContext';
import { getGuestOrderReceipts, saveGuestOrderReceipt } from '../utils/guestOrders';
import { Page, PageHeader } from '../components/ui/Primitives';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function TrackOrder() {
  const [searchParams] = useSearchParams();
  const { formatPrice } = useCurrency();
  const [orderNumber, setOrderNumber] = useState(() => searchParams.get('order') || '');
  const [contact, setContact] = useState(() => searchParams.get('contact') || searchParams.get('email') || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentOrders, setRecentOrders] = useState(() => getGuestOrderReceipts());

  const lookupOrder = useCallback(async (num, contactValue, silent = false) => {
    const cleanNum = String(num || '').trim().toUpperCase();
    const cleanContact = String(contactValue || '').trim();
    if (!cleanNum || !cleanContact) {
      if (!silent) toast.error('Enter both your order number and email or phone number.');
      return;
    }
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const { data } = await api.post('/orders/track', {
        orderNumber: cleanNum,
        contact: cleanContact,
      });
      setOrder(data.order);
      saveGuestOrderReceipt(data.order, cleanContact);
      setRecentOrders(getGuestOrderReceipts());
      if (!silent) toast.success('Order record located.');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          'No matching order found. Please check your order number and email or phone.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const qOrder = searchParams.get('order');
    const qContact = searchParams.get('contact') || searchParams.get('email');
    if (qOrder && qContact) {
      setOrderNumber(qOrder.toUpperCase());
      setContact(qContact);
      lookupOrder(qOrder, qContact, true);
    }
  }, [searchParams, lookupOrder]);

  const handleSubmit = (e) => {
    e.preventDefault();
    lookupOrder(orderNumber, contact, false);
  };

  const fillDemo = () => {
    setOrderNumber('AUR-260301-DEMO');
    setContact('demo@aurenza.pk');
    lookupOrder('AUR-260301-DEMO', 'demo@aurenza.pk', true);
  };

  const copyOrderNumber = async () => {
    if (!order?.orderNumber) return;
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      toast.success(`Copied ${order.orderNumber}`);
    } catch {
      toast.error('Copy blocked by browser.');
    }
  };

  const currentStepIndex = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <Page narrow>
      <PageHeader
        eyebrow="📦 Dispatch Ledger"
        title="Track Your Order"
        text="Check real-time dispatch progress using your order number and email or phone — no account required."
      />

      {recentOrders.length > 0 && (
        <div className="mb-6">
          <p className="label-caps mb-2.5">Recent orders on this device</p>
          <div className="flex flex-wrap gap-2">
            {recentOrders.map((rec) => (
              <button
                type="button"
                key={rec.orderNumber}
                onClick={() => {
                  setOrderNumber(rec.orderNumber);
                  setContact(rec.contact);
                  lookupOrder(rec.orderNumber, rec.contact, true);
                }}
                aria-selected={order?.orderNumber === rec.orderNumber}
                className="chip text-xs px-3.5 py-2"
              >
                <span className="font-semibold">{rec.orderNumber}</span>
                <span className="opacity-75"> · {formatPrice(rec.totalPrice)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="paper-box p-6 md:p-8 mb-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="track-order-number" className="block label-caps mb-1.5">
              Order Number
            </label>
            <input
              id="track-order-number"
              type="text"
              placeholder="e.g. AUR-260301-DEMO"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              required
              className="w-full px-4 py-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="track-contact" className="block label-caps mb-1.5">
              Email or Phone Number
            </label>
            <input
              id="track-contact"
              type="text"
              placeholder="you@example.com or 03001234567"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              required
              className="w-full px-4 py-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={fillDemo}
            className="text-xs underline ink-brass bg-transparent border-0 cursor-pointer"
          >
            Preview sample order (AUR-260301-DEMO)
          </button>

          <button type="submit" disabled={loading} className="btn-primary w-full sm:w-auto">
            {loading ? 'Searching…' : '📦 Track Order'}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="catalogue-alert-error mb-6 text-sm">
          {error}
        </div>
      )}

      {order && (
        <div className="paper-box p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b hairline-rule">
            <div>
              <span className="label-caps">Verified Ledger Entry</span>
              <div className="flex items-center gap-3 mt-1">
                <h2 className="text-2xl font-display">{order.orderNumber}</h2>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  className="text-xs px-3 py-1 rounded-full border border-[var(--border-hairline)] hover:border-[var(--emerald)] cursor-pointer bg-transparent"
                >
                  Copy #
                </button>
              </div>
              <p className="text-xs mt-1 ink-muted">
                Placed on {new Date(order.createdAt).toLocaleDateString()} · Payment:{' '}
                <span className="capitalize font-medium">{order.paymentStatus}</span> (
                {String(order.paymentMethod || '').replace('_', ' ')})
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs ink-muted">Total (PKR)</span>
              <p className="text-2xl font-display text-[var(--emerald)]">
                {formatPrice(order.totalPrice)}
              </p>
            </div>
          </div>

          <div>
            <p className="label-caps mb-3">Delivery Timeline</p>
            {order.orderStatus === 'cancelled' ? (
              <div className="catalogue-alert-error text-center text-sm font-medium">
                This order was cancelled.
              </div>
            ) : order.orderStatus === 'returned' ? (
              <div className="catalogue-alert-brass text-center text-sm font-medium">
                This order was returned. {order.refundedAt && 'Refund has been processed.'}
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {STEPS.map((step, idx) => {
                  const isDone = currentStepIndex >= idx;
                  const isCurrent = currentStepIndex === idx;
                  return (
                    <div key={step} className="flex flex-col items-center">
                      <div
                        className="track-dot mb-1.5"
                        data-done={isDone}
                        data-current={isCurrent}
                      >
                        {isDone ? '✓' : idx + 1}
                      </div>
                      <span className={`capitalize ${isDone ? 'font-medium' : 'ink-muted'}`}>
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 border-t hairline-rule">
            <p className="label-caps mb-3">Order Items</p>
            <div className="space-y-3">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-14 object-cover bag-drawer-thumb"
                      />
                    )}
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs ink-muted">
                        Qty: {item.quantity} {item.variantSku && `· Variant: ${item.variantSku}`}
                      </p>
                    </div>
                  </div>
                  <span className="font-medium">
                    {formatPrice(Number(item.price || 0) * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {(order.courier || order.trackingNumber || order.giftPackaging === 'cedar_box') && (
            <div className="pt-4 border-t hairline-rule grid sm:grid-cols-2 gap-4 text-xs">
              {(order.courier || order.trackingNumber) && (
                <div className="paper-box p-4">
                  <p className="label-caps mb-1">🚚 Courier Dispatch</p>
                  <p className="text-sm font-medium">{order.courier || 'Partner Courier'}</p>
                  {order.trackingNumber && (
                    <p className="mt-0.5 ink-soft">Waybill #{order.trackingNumber}</p>
                  )}
                  {order.shippedAt && (
                    <p className="mt-0.5 ink-muted">
                      Handed over {new Date(order.shippedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              )}

              <div className="paper-box p-4">
                <p className="label-caps mb-1">🎁 Parcel Presentation</p>
                <p className="text-sm font-medium">
                  {order.giftPackaging === 'cedar_box'
                    ? 'Lahore Cedar Gift Box'
                    : 'Unbleached Cotton Pouch'}
                </p>
                {order.hideGiftPrice && (
                  <p className="mt-0.5 ink-muted">Gift slip printed without pricing</p>
                )}
              </div>
            </div>
          )}

          {order.shippingAddress && (
            <div className="pt-4 border-t hairline-rule text-xs ink-muted">
              <p className="label-caps mb-1">Shipping Destination</p>
              <p className="text-sm font-medium">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.street}, {order.shippingAddress.city}</p>
              {order.shippingAddress.province && <p>{order.shippingAddress.province}</p>}
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
