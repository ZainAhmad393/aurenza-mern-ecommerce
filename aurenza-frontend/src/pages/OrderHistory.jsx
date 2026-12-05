import { useEffect, useState } from 'react';
import api from '../api/axios';
import { Page, PageHeader } from '../components/ui/Primitives';

const statusClass = {
  pending: 'ink-muted',
  confirmed: 'ink-brass',
  processing: 'ink-brass',
  shipped: 'ink-green',
  delivered: 'ink-green',
  cancelled: 'ink-oxblood',
};

const OrderHistory = () => {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    api.get('/orders/mine').then((res) => setOrders(Array.isArray(res.data) ? res.data : (res.data.items || []))).catch(() => {});
  }, []);

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Order Archive"
        title="Your orders"
        text="Review past purchases, shipment milestones, and order totals."
      />
      {orders.length === 0 ? (
        <p className="text-center ink-muted">No orders yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o._id} className="card-surface p-5 flex justify-between items-center flex-wrap gap-3">
              <div>
                <p className="font-display text-xl">{o.orderNumber}</p>
                <p className="text-sm ink-soft">
                  {new Date(o.createdAt).toLocaleDateString()} · {o.items?.length || 0} item(s)
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium ink-brass">
                  Rs. {Number(o.totalPrice || 0).toLocaleString('en-PK')}
                </p>
                <p className={`text-xs font-medium capitalize ${statusClass[o.orderStatus] || 'ink-muted'}`}>
                  {o.orderStatus}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
};

export default OrderHistory;
