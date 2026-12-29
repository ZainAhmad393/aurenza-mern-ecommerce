import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Clock, Copy, Gift, MessageCircle, Package, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { getGuestOrderReceipts, saveGuestOrderReceipt } from '../utils/guestOrders';
import { openAtelierAgent } from '../utils/agentEvents';
import { Page, PageHeader } from '../components/ui/Primitives';

const STEPS = [
  { key: 'pending', label: 'Awaiting Confirm' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Crafting' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

const CHANNEL_LABELS = {
  email_button: 'Confirmed via Email Link',
  whatsapp: 'Confirmed via WhatsApp',
  admin_manual: 'Confirmed by Studio',
  customer_account: 'Confirmed in Account',
};

export default function TrackOrder() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();
  const { config } = useStoreConfig();
  const [orderNumber, setOrderNumber] = useState(() => searchParams.get('order') || '');
  const [contact, setContact] = useState(() => searchParams.get('contact') || searchParams.get('email') || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmingToken, setConfirmingToken] = useState(false);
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
    const qToken = searchParams.get('confirmToken');

    if (qOrder && qToken) {
      const cleanOrder = qOrder.toUpperCase();
      setOrderNumber(cleanOrder);
      if (qContact) setContact(qContact);
      setConfirmingToken(true);
      setError('');

      api
        .post('/orders/confirm', { orderNumber: cleanOrder, token: qToken, channel: 'email_button' })
        .then(({ data }) => {
          if (data?.order) {
            setOrder(data.order);
            if (qContact) {
              saveGuestOrderReceipt(data.order, qContact);
              setRecentOrders(getGuestOrderReceipts());
            }
            toast.success(
              data.alreadyConfirmed
                ? `Order ${cleanOrder} is already confirmed.`
                : `Order ${cleanOrder} confirmed! Our atelier has queued it.`
            );
          }
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('confirmToken');
          navigate(`/track-order?${nextParams.toString()}`, { replace: true });
        })
        .catch((err) => {
          setError(
            err.response?.data?.message ||
              err.userMessage ||
              'Could not verify confirmation link.'
          );
          if (qContact) lookupOrder(cleanOrder, qContact, true);
        })
        .finally(() => setConfirmingToken(false));
      return;
    }

    if (qOrder && qContact) {
      setOrderNumber(qOrder.toUpperCase());
      setContact(qContact);
      lookupOrder(qOrder, qContact, true);
    }
  }, [searchParams, lookupOrder, navigate]);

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

  const currentStepIndex = order ? STEPS.findIndex((s) => s.key === order.orderStatus) : -1;
  const studioWaDigits = String(config?.studioWhatsapp || '+923413651855').replace(/\D+/g, '');
  const whatsappConfirmUrl =
    order && studioWaDigits
      ? `https://wa.me/${studioWaDigits}?text=${encodeURIComponent(
          `Assalam-o-Alaikum AURENZA! Please CONFIRM my order ${order.orderNumber} (${formatPrice(
            order.totalPrice
          )}) placed under ${order.shippingAddress?.fullName || contact}.`
        )}`
      : '';

  return (
    <Page narrow>
      <PageHeader
        title="Track Your Order"
        text="Check real-time dispatch progress and confirm pending orders using your order number and email or phone."
      />

      {recentOrders.length > 0 && (
        <div className="mb-6">
          <p className="text-xs font-medium ink-muted mb-2.5">Recent orders on this device</p>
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
            <label htmlFor="track-order-number" className="block text-xs font-medium ink-soft mb-1.5">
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
            <label htmlFor="track-contact" className="block text-xs font-medium ink-soft mb-1.5">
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
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={fillDemo}
              className="text-xs underline ink-brass bg-transparent border-0 cursor-pointer"
            >
              Preview sample order (AUR-260301-DEMO)
            </button>
            <button
              type="button"
              onClick={() =>
                openAtelierAgent({
                  prompt: orderNumber
                    ? `Help me with order ${orderNumber}${contact ? ` (${contact})` : ''} — check its confirmation/delivery status or help resolve an issue.`
                    : 'I need help tracking my order, confirming a pending order, or reporting an issue.',
                })
              }
              className="inline-flex items-center gap-1.5 text-sm underline text-[var(--color-primary-text)] bg-transparent border-0 cursor-pointer"
            >
              <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" />
              Chat with us for help
            </button>
          </div>

          <button type="submit" disabled={loading || confirmingToken} className="btn-primary w-full sm:w-auto">
            <Package size={15} strokeWidth={1.5} />
            {confirmingToken ? 'Confirming Order…' : loading ? 'Searching…' : 'Track Order'}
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium ink-muted">Verified Order</span>
                {order.orderStatus === 'pending' ? (
                  <span className="catalogue-badge-brass inline-flex items-center gap-1">
                    <Clock size={12} strokeWidth={1.5} /> Awaiting Customer Confirmation
                  </span>
                ) : CHANNEL_LABELS[order.confirmationChannel] ? (
                  <span className="catalogue-badge-green inline-flex items-center gap-1">
                    <Check size={12} strokeWidth={1.5} /> {CHANNEL_LABELS[order.confirmationChannel]}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-3 mt-1">
                <h2 className="text-2xl font-display">{order.orderNumber}</h2>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-[var(--radius)] border border-[var(--color-border)] hover:border-[var(--color-primary)] cursor-pointer bg-transparent"
                >
                  <Copy size={12} strokeWidth={1.5} /> Copy #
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
              <p className="text-2xl font-display text-[var(--color-primary-text)]">
                {formatPrice(order.totalPrice)}
              </p>
            </div>
          </div>

          {order.orderStatus === 'pending' && (
            <div className="p-4 rounded-[var(--radius)] bg-[var(--color-surface-alt)] border border-[var(--color-accent)] flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display text-lg text-[var(--color-primary-text)]">Action Required: Confirm Your Order</p>
                <p className="text-xs ink-soft leading-relaxed max-w-xl">
                  We have sent a <strong>Confirm My Order</strong> button to your email. You can also confirm right now via our concierge WhatsApp, or wait for manual confirmation by our team.
                </p>
              </div>
              {whatsappConfirmUrl && (
                <a
                  href={whatsappConfirmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary text-xs px-4 py-2.5 shrink-0"
                >
                  <MessageCircle size={14} strokeWidth={1.5} />
                  Confirm on WhatsApp
                </a>
              )}
            </div>
          )}

          <div>
            <p className="text-xs font-medium ink-muted mb-3">Delivery Timeline</p>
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
                    <div key={step.key} className="flex flex-col items-center">
                      <div
                        className="track-dot mb-1.5"
                        data-done={isDone}
                        data-current={isCurrent}
                      >
                        {isDone ? <Check size={12} strokeWidth={2} /> : idx + 1}
                      </div>
                      <span className={isDone ? 'font-medium' : 'ink-muted'}>
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 border-t hairline-rule">
            <p className="text-xs font-medium ink-muted mb-3">Order Items</p>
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
                  <p className="text-xs font-medium ink-muted mb-1 flex items-center gap-1.5">
                    <Truck size={13} strokeWidth={1.5} /> Courier Dispatch
                  </p>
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
                <p className="text-xs font-medium ink-muted mb-1 flex items-center gap-1.5">
                  <Gift size={13} strokeWidth={1.5} /> Parcel Presentation
                </p>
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
              <p className="text-xs font-medium ink-muted mb-1">Shipping Destination</p>
              <p className="text-sm font-medium text-[var(--color-ink)]">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.street}, {order.shippingAddress.city}</p>
              {order.shippingAddress.province && <p>{order.shippingAddress.province}</p>}
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
