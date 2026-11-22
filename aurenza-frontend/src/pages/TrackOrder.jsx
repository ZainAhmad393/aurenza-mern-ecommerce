import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { Page, PageHeader } from '../components/ui/Primitives';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function TrackOrder() {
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
      toast.success('Order found!');
    } catch (err) {
      setError(err.userMessage || 'No matching order found. Please check your order number and email.');
    } finally {
      setLoading(false);
    }
  };

  const currentStepIndex = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <Page className="pt-32 pb-24 max-w-3xl mx-auto px-4">
      <PageHeader
        title="Track Your Order"
        text="Check real-time delivery and payment status for any customer or guest order."
      />

      <form
        onSubmit={handleSubmit}
        className="card-surface rounded-2xl p-6 md:p-8 mb-8 border border-[#e8dfd2] shadow-sm bg-white"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#796d5e] mb-1.5">
              Order Number
            </label>
            <input
              type="text"
              placeholder="e.g. AUR-123456-ABCD"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              required
              className="w-full rounded-lg border border-[#ded3c3] bg-[#faf6f0] px-4 py-3 text-sm focus:border-[#b8935f] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#796d5e] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-[#ded3c3] bg-[#faf6f0] px-4 py-3 text-sm focus:border-[#b8935f] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-full bg-[#30291f] px-6 py-3.5 text-sm font-medium text-white transition hover:bg-[#4a3f30] disabled:opacity-60"
        >
          {loading ? 'Searching…' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {order && (
        <div className="card-surface rounded-2xl p-6 md:p-8 border border-[#e8dfd2] shadow-sm bg-white space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eee5d9] pb-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#a17a43]">Verified Order</span>
              <h2 className="text-2xl font-serif text-[#30291f] mt-1">{order.orderNumber}</h2>
              <p className="text-xs text-[#85786a] mt-1">
                Placed on {new Date(order.createdAt).toLocaleDateString()} · Payment:{' '}
                <span className="capitalize font-medium">{order.paymentStatus}</span> ({order.paymentMethod.replace('_', ' ')})
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-[#85786a]">Total</span>
              <p className="text-2xl font-serif text-[#b8935f]">Rs. {Number(order.totalPrice).toLocaleString()}</p>
            </div>
          </div>

          {/* Status Timeline */}
          <div>
            <p className="text-xs uppercase tracking-wider text-[#796d5e] mb-3 font-semibold">Delivery Timeline</p>
            {order.orderStatus === 'cancelled' ? (
              <div className="rounded-xl bg-red-50 p-4 text-center text-sm font-medium text-red-700">
                This order was cancelled.
              </div>
            ) : order.orderStatus === 'returned' ? (
              <div className="rounded-xl bg-amber-50 p-4 text-center text-sm font-medium text-amber-800">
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
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 transition ${
                          isDone
                            ? 'bg-[#b8935f] text-white shadow-sm'
                            : 'bg-[#eee5d9] text-[#85786a]'
                        } ${isCurrent ? 'ring-2 ring-[#72552f] ring-offset-2' : ''}`}
                      >
                        {idx + 1}
                      </div>
                      <span className={`capitalize ${isDone ? 'font-semibold text-[#30291f]' : 'text-[#a19689]'}`}>
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Items */}
          <div className="border-t border-[#eee5d9] pt-4">
            <p className="text-xs uppercase tracking-wider text-[#796d5e] mb-3 font-semibold">Order Items</p>
            <div className="space-y-3">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3">
                    {item.image && (
                      <img src={item.image} alt={item.name} className="w-12 h-12 rounded-lg object-cover border" />
                    )}
                    <div>
                      <p className="font-medium text-[#30291f]">{item.name}</p>
                      <p className="text-xs text-[#85786a]">
                        Qty: {item.quantity} {item.variantSku && `· Variant: ${item.variantSku}`}
                      </p>
                    </div>
                  </div>
                  <span className="font-medium text-[#30291f]">
                    Rs. {Number(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Shipping Address */}
          {order.shippingAddress && (
            <div className="border-t border-[#eee5d9] pt-4 text-xs text-[#796d5e]">
              <p className="uppercase tracking-wider font-semibold mb-1">Shipping Destination</p>
              <p className="text-sm font-medium text-[#30291f]">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.street}, {order.shippingAddress.city}</p>
              {order.shippingAddress.province && <p>{order.shippingAddress.province}</p>}
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
