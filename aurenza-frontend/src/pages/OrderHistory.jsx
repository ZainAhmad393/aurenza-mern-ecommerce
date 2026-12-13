import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { Page, PageHeader } from '../components/ui/Primitives';

const statusClass = {
  pending: 'ink-muted',
  confirmed: 'ink-brass',
  processing: 'ink-brass',
  shipped: 'ink-green',
  delivered: 'ink-green',
  cancelled: 'ink-oxblood',
};

const CHANNEL_BADGES = {
  email_button: 'Confirmed via Email',
  whatsapp: 'Confirmed via WhatsApp',
  admin_manual: 'Confirmed by Studio',
  customer_account: 'Confirmed in Account',
};

const OrderHistory = () => {
  const [orders, setOrders] = useState([]);
  const [confirmingId, setConfirmingId] = useState(null);
  const { formatPrice } = useCurrency();
  const { config } = useStoreConfig();

  const loadOrders = useCallback(() => {
    api
      .get('/orders/mine')
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : (res.data.items || [])))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleConfirm = async (order) => {
    setConfirmingId(order._id);
    try {
      await api.post(`/orders/${order._id}/confirm`);
      toast.success(`Order ${order.orderNumber} confirmed.`);
      loadOrders();
    } catch (err) {
      toast.error(err.userMessage || 'Could not confirm order.');
    } finally {
      setConfirmingId(null);
    }
  };

  const studioWaDigits = String(config?.studioWhatsapp || '+923413651855').replace(/\D+/g, '');

  return (
    <Page narrow>
      <PageHeader
        title="Your orders"
        text="Confirm pending orders via email or WhatsApp and track shipment milestones."
      />
      {orders.length === 0 ? (
        <p className="text-center ink-muted">No orders yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const waUrl = studioWaDigits
              ? `https://wa.me/${studioWaDigits}?text=${encodeURIComponent(
                  `Assalam-o-Alaikum AURENZA, please CONFIRM my order ${o.orderNumber} (${formatPrice(o.totalPrice)}).`
                )}`
              : '';
            return (
              <div key={o._id} className="card-surface p-5 flex justify-between items-center flex-wrap gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-xl">{o.orderNumber}</p>
                    {o.orderStatus === 'pending' && (
                      <span className="catalogue-badge-brass inline-flex items-center gap-1">
                        <Clock size={12} strokeWidth={1.5} /> Awaiting Confirmation
                      </span>
                    )}
                    {o.confirmationChannel && CHANNEL_BADGES[o.confirmationChannel] && (
                      <span className="catalogue-badge-green">{CHANNEL_BADGES[o.confirmationChannel]}</span>
                    )}
                  </div>
                  <p className="text-sm ink-soft">
                    {new Date(o.createdAt).toLocaleDateString()} · {o.items?.length || 0} item(s)
                    {o.giftPackaging === 'cedar_box' ? ' · Cedar Box' : ''}
                  </p>
                  {o.trackingNumber && (
                    <p className="text-xs ink-muted mt-1">
                      Courier: {o.courier || 'Dispatch'} · Waybill #{o.trackingNumber}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {o.orderStatus === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={confirmingId === o._id}
                        onClick={() => handleConfirm(o)}
                        className="btn-primary text-xs px-3.5 py-2"
                      >
                        <Check size={14} strokeWidth={1.5} />
                        {confirmingId === o._id ? 'Confirming…' : 'Confirm Order'}
                      </button>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary text-xs px-3.5 py-2"
                        >
                          <MessageCircle size={14} strokeWidth={1.5} /> WhatsApp
                        </a>
                      )}
                    </div>
                  )}
                  <div className="text-right">
                    <p className="font-medium ink-brass">{formatPrice(o.totalPrice)}</p>
                    <p className={`text-xs font-medium capitalize ${statusClass[o.orderStatus] || 'ink-muted'}`}>
                      {o.orderStatus}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
};

export default OrderHistory;
