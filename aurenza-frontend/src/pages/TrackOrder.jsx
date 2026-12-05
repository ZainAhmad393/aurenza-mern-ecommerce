import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCurrency } from '../context/CurrencyContext';
import { Page, PageHeader } from '../components/ui/Primitives';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function TrackOrder() {
  const { formatPrice } = useCurrency();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) {
      toast.error('Please enter both your order number and email address.');
      return;
    }
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const { data } = await api.post('/orders/track', {
        orderNumber: orderNumber.trim(),
        email: email.trim(),
      });
      setOrder(data.order);
      toast.success('Order record located.');
    } catch (err) {
      setError(err.userMessage || 'No matching order found. Please check your order number and email.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setOrderNumber('AUR-260301-DEMO');
    setEmail('demo@aurenza.pk');
  };

  const currentStepIndex = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Dispatch Ledger"
        title="Track Your Order"
        text="Check dispatch progress and payment status for any customer or guest order."
      />

      <form onSubmit={handleSubmit} className="paper-box p-6 md:p-8 mb-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block label-caps mb-1.5">
              Order Number
            </label>
            <input
              type="text"
              placeholder="e.g. AUR-260301-DEMO"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              required
              className="w-full px-4 py-3 text-sm"
            />
          </div>
          <div>
            <label className="block label-caps mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
            {loading ? 'Searching…' : 'Track Order'}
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
              <h2 className="text-2xl font-display mt-1">{order.orderNumber}</h2>
              <p className="text-xs mt-1 ink-muted">
                Placed on {new Date(order.createdAt).toLocaleDateString()} · Payment:{' '}
                <span className="capitalize font-medium">{order.paymentStatus}</span> (
                {String(order.paymentMethod || '').replace('_', ' ')})
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs ink-muted">Total</span>
              <p className="text-2xl font-display ink-brass">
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
                        {idx + 1}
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
                  <p className="label-caps mb-1">Courier Dispatch</p>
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
                <p className="label-caps mb-1">Parcel Presentation</p>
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
