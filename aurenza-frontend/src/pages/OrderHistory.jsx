import { useEffect, useState } from 'react';
import api from '../api/axios';

const statusColor = {
  pending: 'var(--text-muted)',
  confirmed: 'var(--text-gold)',
  processing: 'var(--text-gold)',
  shipped: 'var(--champagne-gold)',
  delivered: '#4CAF50',
  cancelled: '#E05353',
};

const OrderHistory = () => {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    api.get('/orders/mine').then((res) => setOrders(Array.isArray(res.data) ? res.data : (res.data.items || []))).catch(() => {});
  }, []);

  return (
    <div className="pt-32 pb-24 px-6 max-w-4xl mx-auto">
      <h1 className="text-4xl mb-10 text-center">Your Orders</h1>
      {orders.length === 0 ? (
        <p className="text-center" style={{ color: 'var(--text-muted)' }}>No orders yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o._id} className="card-surface rounded-xl p-5 flex justify-between items-center flex-wrap gap-3">
              <div>
                <p className="font-display">{o.orderNumber}</p>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{new Date(o.createdAt).toLocaleDateString()} · {o.items.length} item(s)</p>
              </div>
              <div className="text-right">
                <p style={{ color: 'var(--text-gold)' }}>Rs. {o.totalPrice.toLocaleString()}</p>
                <p className="text-sm capitalize" style={{ color: statusColor[o.orderStatus] }}>{o.orderStatus}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default OrderHistory;
