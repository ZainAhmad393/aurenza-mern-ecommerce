import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiLock } from 'react-icons/fi';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getProductImageSrc } from '../utils/productImages';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const Checkout = () => {
  const { cart, cartTotal, fetchCart, clearGuestCart, isGuestCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    street: '',
    city: '',
    province: '',
    postalCode: '',
  });
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [bankDetails, setBankDetails] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [dismissedLoginPrompt, setDismissedLoginPrompt] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [checkoutKey] = useState(
    () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  );

  useEffect(() => {
    const saved = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
    if (saved) {
      setForm({
        fullName: saved.fullName || '',
        phone: saved.phone || '',
        street: saved.street || '',
        city: saved.city || '',
        province: saved.province || '',
        postalCode: saved.postalCode || '',
      });
    }
  }, [user?._id]);

  const items = cart?.items || [];
  if (items.length === 0) {
    return (
      <Page>
        <EmptyState
          title="Your bag is empty"
          text="Add at least one piece to your bag before proceeding to checkout."
          to="/collections"
          cta="Browse jewellery"
        />
      </Page>
    );
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handlePaymentMethodChange = (method) => {
    setPaymentMethod(method);
    if (method === 'bank_transfer' && !bankDetails) {
      api
        .get('/payments/bank-details')
        .then((res) => setBankDetails(res.data))
        .catch(() => toast.error('Could not load bank details. Please try again.'));
    }
  };

  const applyCoupon = async () => {
    try {
      const payloadItems = items.map((item) => ({
        productId: item.product?._id,
        quantity: item.quantity,
        variantSku: item.variantSku,
      }));
      const { data } = await api.post('/coupons/validate', {
        code: couponCode,
        items: payloadItems,
      });
      setCouponResult(data);
      toast.success('Coupon applied.');
    } catch (err) {
      setCouponResult(null);
      toast.error(err.userMessage || 'Coupon is not valid.');
    }
  };

  const placeOrder = async () => {
    if (!form.fullName || !form.phone || !form.street || !form.city) {
      return toast.error('Please fill in all required shipping details.');
    }
    if (isGuestCart && (!guest.name || !guest.email || !guest.phone)) {
      return toast.error('Please fill in your name, email and phone for order confirmation.');
    }
    if (paymentMethod === 'easypaisa' || paymentMethod === 'jazzcash') {
      return toast.error(
        `${paymentMethod === 'easypaisa' ? 'EasyPaisa' : 'JazzCash'} online payment is not configured yet. Please choose Cash on Delivery or Bank Transfer.`
      );
    }

    setPlacing(true);
    try {
      let order;
      if (user) {
        const { data } = await api.post(
          '/orders',
          { shippingAddress: form, paymentMethod, couponCode: couponResult?.code },
          { headers: { 'Idempotency-Key': checkoutKey } }
        );
        order = data;
        fetchCart();
      } else {
        const { data } = await api.post(
          '/orders/guest',
          {
            items: items.map((i) => ({
              productId: i.product._id,
              quantity: i.quantity,
              variantSku: i.variantSku,
            })),
            shippingAddress: form,
            paymentMethod,
            guestName: guest.name,
            guestEmail: guest.email,
            guestPhone: guest.phone,
            couponCode: couponResult?.code,
          },
          { headers: { 'Idempotency-Key': checkoutKey } }
        );
        order = data;
        clearGuestCart();
      }
      toast.success(`Order ${order.orderNumber} placed!`);
      navigate(user ? '/orders' : '/track-order');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not place order.');
    } finally {
      setPlacing(false);
    }
  };

  const discount = Number(couponResult?.discount || 0);
  const estimatedTotal = Math.max(0, cartTotal - discount);

  return (
    <Page>
      <PageHeader eyebrow="Secure Order" title="Checkout" />

      {!user && !dismissedLoginPrompt && (
        <div
          className="card-surface p-5 mb-8 flex items-center justify-between flex-wrap gap-4"
          style={{ borderColor: 'var(--border-gold)' }}
        >
          <div>
            <p className="font-display text-xl">Have an Aurenza account?</p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Sign in to track your orders in one place and use saved addresses.
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/login" className="btn-primary">Sign in</Link>
            <button
              type="button"
              onClick={() => setDismissedLoginPrompt(true)}
              className="btn-outline"
            >
              Continue as guest
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-8 items-start">
        {/* Left: Form */}
        <div className="space-y-6">
          {!user && (
            <section className="card-surface p-6">
              <h2 className="font-display text-2xl mb-4">Contact Details</h2>
              <div className="grid md:grid-cols-3 gap-4">
                <input
                  placeholder="Full Name *"
                  value={guest.name}
                  onChange={(e) => setGuest({ ...guest, name: e.target.value })}
                  className="px-4 py-3 text-sm"
                />
                <input
                  placeholder="Email *"
                  type="email"
                  value={guest.email}
                  onChange={(e) => setGuest({ ...guest, email: e.target.value })}
                  className="px-4 py-3 text-sm"
                />
                <input
                  placeholder="Phone *"
                  value={guest.phone}
                  onChange={(e) => setGuest({ ...guest, phone: e.target.value })}
                  className="px-4 py-3 text-sm"
                />
              </div>
            </section>
          )}

          <section className="card-surface p-6">
            <h2 className="font-display text-2xl mb-4">Shipping Address</h2>
            {user?.addresses?.length > 0 && (
              <label className="mb-4 block text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Use a saved address
                <select
                  className="mt-2 w-full px-4 py-3 text-sm"
                  defaultValue=""
                  onChange={(e) => {
                    const a = user.addresses.find((x) => (x._id || x.label) === e.target.value);
                    if (a) {
                      setForm({
                        fullName: a.fullName || '',
                        phone: a.phone || '',
                        street: a.street || '',
                        city: a.city || '',
                        province: a.province || '',
                        postalCode: a.postalCode || '',
                      });
                    }
                  }}
                >
                  <option value="">Enter a different address</option>
                  {user.addresses.map((a, i) => (
                    <option key={a._id || i} value={a._id || a.label}>
                      {a.label || `Address ${i + 1}`} — {a.street}, {a.city}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {[
                { name: 'fullName', label: 'Recipient Full Name *' },
                { name: 'phone', label: 'Phone Number *' },
                { name: 'street', label: 'Street Address *' },
                { name: 'city', label: 'City *' },
                { name: 'province', label: 'Province' },
                { name: 'postalCode', label: 'Postal Code' },
              ].map((field) => (
                <input
                  key={field.name}
                  name={field.name}
                  placeholder={field.label}
                  value={form[field.name]}
                  onChange={handleChange}
                  className="px-4 py-3 text-sm"
                />
              ))}
            </div>
          </section>

          <section className="card-surface p-6">
            <h2 className="font-display text-2xl mb-4">Payment Method</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'cod', label: 'Cash on Delivery' },
                { key: 'bank_transfer', label: 'Bank Transfer' },
                { key: 'easypaisa', label: 'EasyPaisa (Soon)' },
                { key: 'jazzcash', label: 'JazzCash (Soon)' },
              ].map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => handlePaymentMethodChange(m.key)}
                  className={paymentMethod === m.key ? 'btn-primary' : 'btn-outline'}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentMethod === 'bank_transfer' && bankDetails && (
              <div
                className="mt-4 p-4 text-sm space-y-2"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {bankDetails.banks?.map((b) => (
                  <p key={b.bank}>
                    <strong>{b.bank}</strong> — {b.accountTitle} — Acc# {b.accountNumber} — IBAN {b.iban}
                  </p>
                ))}
                <p className="text-xs">{bankDetails.instructions}</p>
              </div>
            )}
          </section>
        </div>

        {/* Right: Sticky Summary */}
        <aside className="card-surface p-6 space-y-5 sticky" style={{ top: 'calc(var(--nav-h, 96px) + 20px)' }}>
          <h2 className="font-display text-2xl">Order Summary</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item._id} className="flex items-center gap-3 text-sm">
                <img
                  src={getProductImageSrc(item.product)}
                  alt={item.product?.name}
                  className="w-12 h-14 object-cover shrink-0"
                  style={{ border: '1px solid var(--border-subtle)' }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item.product?.name}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Qty {item.quantity}{item.variantSku ? ` · ${item.variantSku}` : ''}
                  </p>
                </div>
                <span className="font-medium">
                  Rs. {(Number(item.price || 0) * item.quantity).toLocaleString('en-PK')}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <div className="flex gap-2">
              <input
                aria-label="Coupon code"
                placeholder="Discount code"
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  setCouponResult(null);
                }}
                className="min-w-0 flex-1 px-3 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={applyCoupon}
                disabled={!couponCode.trim()}
                className="btn-outline px-4"
              >
                Apply
              </button>
            </div>
            {couponResult && (
              <p className="mt-2 text-xs" style={{ color: 'var(--text-gold)' }}>
                {couponResult.code} applied (−Rs. {discount.toLocaleString('en-PK')})
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm pt-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
              <span>Rs. {cartTotal.toLocaleString('en-PK')}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between" style={{ color: 'var(--text-gold)' }}>
                <span>Discount</span>
                <span>−Rs. {discount.toLocaleString('en-PK')}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <span className="text-xs uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                Estimated Total
              </span>
              <span className="font-display text-3xl">
                Rs. {estimatedTotal.toLocaleString('en-PK')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={placeOrder}
            disabled={placing}
            className="btn-primary w-full"
          >
            <FiLock size={14} />
            {placing ? 'Placing Order…' : 'Place Order'}
          </button>
        </aside>
      </div>
    </Page>
  );
};

export default Checkout;