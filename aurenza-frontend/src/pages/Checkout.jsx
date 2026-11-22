import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const Checkout = () => {
  const { cart, cartTotal, fetchCart, clearGuestCart, isGuestCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', phone: '', street: '', city: '', province: '', postalCode: '' });
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [bankDetails, setBankDetails] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [dismissedLoginPrompt, setDismissedLoginPrompt] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [checkoutKey] = useState(() => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);

  useEffect(() => { const saved = user?.addresses?.find(a=>a.isDefault) || user?.addresses?.[0]; if(saved) setForm({fullName:saved.fullName||'',phone:saved.phone||'',street:saved.street||'',city:saved.city||'',province:saved.province||'',postalCode:saved.postalCode||''}); }, [user?._id]);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const loadBankDetails = async () => {
    const { data } = await api.get('/payments/bank-details');
    setBankDetails(data);
  };

  const handlePaymentMethodChange = (method) => {
    setPaymentMethod(method);
    if (method === 'bank_transfer') loadBankDetails().catch(() => toast.error('Could not load bank details. Please try again.'));
  };

  const applyCoupon = async () => { try { const items = cart.items.map((item) => ({ productId: item.product?._id, quantity: item.quantity, variantSku: item.variantSku })); const { data } = await api.post('/coupons/validate', { code: couponCode, items }); setCouponResult(data); toast.success('Coupon applied.'); } catch (err) { setCouponResult(null); toast.error(err.userMessage || 'Coupon is not valid.'); } };

  const placeOrder = async () => {
    if (!form.fullName || !form.phone || !form.street || !form.city) {
      return toast.error('Please fill in all shipping details');
    }
    if (isGuestCart && (!guest.name || !guest.email || !guest.phone)) {
      return toast.error('Please fill in your name, email and phone so we can send your order confirmation');
    }

    if (paymentMethod === 'easypaisa' || paymentMethod === 'jazzcash') {
      return toast.error(`${paymentMethod === 'easypaisa' ? 'EasyPaisa' : 'JazzCash'} online payment is not configured yet. Please choose Cash on Delivery or Bank Transfer.`);
    }

    setPlacing(true);
    try {
      let order;
      if (user) {
        const { data } = await api.post('/orders', { shippingAddress: form, paymentMethod, couponCode: couponResult?.code }, { headers: { 'Idempotency-Key': checkoutKey } });
        order = data;
        fetchCart();
      } else {
        const { data } = await api.post('/orders/guest', {
          items: cart.items.map((i) => ({ productId: i.product._id, quantity: i.quantity, variantSku: i.variantSku })),
          shippingAddress: form,
          paymentMethod,
          guestName: guest.name,
          guestEmail: guest.email,
          guestPhone: guest.phone,
          couponCode: couponResult?.code,
        }, { headers: { 'Idempotency-Key': checkoutKey } });
        order = data;
        clearGuestCart();
      }
      toast.success(`Order ${order.orderNumber} received. Payment status: pending.`);
      navigate(user ? '/orders' : '/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not place order');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="pt-32 pb-24 px-6 max-w-4xl mx-auto">
      <h1 className="text-4xl mb-6 text-center">Checkout</h1>

      {/* Gentle login nudge - never blocks the guest from ordering */}
      {!user && !dismissedLoginPrompt && (
        <div className="card-surface rounded-xl p-5 mb-8 flex items-center justify-between flex-wrap gap-4" style={{ border: '1px solid var(--border-gold)' }}>
          <div>
            <p className="font-display mb-1">Have an Aurenza account?</p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Login to track your orders in one place and check out faster next time.
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/login" className="btn-primary text-sm">Login</Link>
            <button onClick={() => setDismissedLoginPrompt(true)} className="btn-outline text-sm">Continue as Guest</button>
          </div>
        </div>
      )}

      {!user && (
        <div className="card-surface rounded-xl p-6 mb-6">
          <h2 className="font-display text-lg mb-4">Your Details</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <input placeholder="Full Name" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })}
              className="px-4 py-3 rounded-lg outline-none" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }} />
            <input placeholder="Email (for order confirmation)" type="email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })}
              className="px-4 py-3 rounded-lg outline-none" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }} />
            <input placeholder="Phone" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })}
              className="px-4 py-3 rounded-lg outline-none" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }} />
          </div>
        </div>
      )}

      <div className="card-surface rounded-xl p-6 mb-6">
        <h2 className="font-display text-lg mb-4">Shipping Address</h2>
        {user?.addresses?.length>0 && <label className="mb-4 block text-sm">Use a saved address<select className="mt-2 w-full rounded-lg px-4 py-3" style={{background:'var(--bg-secondary)',border:'1px solid var(--border-subtle)'}} defaultValue="" onChange={e=>{const a=user.addresses.find(x=>(x._id||x.label)===e.target.value);if(a)setForm({fullName:a.fullName||'',phone:a.phone||'',street:a.street||'',city:a.city||'',province:a.province||'',postalCode:a.postalCode||''})}}><option value="">Enter a different address</option>{user.addresses.map((a,i)=><option key={a._id||i} value={a._id||a.label}>{a.label||`Address ${i+1}`} — {a.street}, {a.city}</option>)}</select></label>}
        <div className="grid md:grid-cols-2 gap-4">
          {['fullName', 'phone', 'street', 'city', 'province', 'postalCode'].map((field) => (
            <input
              key={field}
              name={field}
              placeholder={field.replace(/([A-Z])/g, ' $1')}
              value={form[field]}
              onChange={handleChange}
              className="px-4 py-3 rounded-lg outline-none"
              style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
            />
          ))}
        </div>
      </div>

      <div className="card-surface rounded-xl p-6 mb-6">
        <h2 className="font-display text-lg mb-4">Discount code</h2>
        <div className="flex flex-wrap gap-3"><input aria-label="Coupon code" placeholder="Enter coupon code" value={couponCode} onChange={e=>{setCouponCode(e.target.value.toUpperCase());setCouponResult(null)}} className="min-w-0 flex-1 rounded-lg px-4 py-3 outline-none" style={{background:'var(--bg-secondary)',border:'1px solid var(--border-subtle)'}}/><button type="button" onClick={applyCoupon} disabled={!couponCode.trim()} className="btn-outline">Apply code</button></div>
        {couponResult && <p className="mt-3 text-sm" style={{color:'var(--text-gold)'}}>Code {couponResult.code} applied — Rs. {couponResult.discount.toLocaleString()} discount. Final amount is recalculated securely when you place the order.</p>}
      </div>

      <div className="card-surface rounded-xl p-6 mb-6">
        <h2 className="font-display text-lg mb-4">Payment Method</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { key: 'cod', label: 'Cash on Delivery' },
            { key: 'easypaisa', label: 'EasyPaisa (soon)' },
            { key: 'jazzcash', label: 'JazzCash (soon)' },
            { key: 'bank_transfer', label: 'Bank Transfer' },
          ].map((m) => (
            <button key={m.key} onClick={() => handlePaymentMethodChange(m.key)} className={paymentMethod === m.key ? 'btn-primary' : 'btn-outline'}>
              {m.label}
            </button>
          ))}
        </div>

        {paymentMethod === 'bank_transfer' && bankDetails && (
          <div className="mt-4 text-sm space-y-2" style={{ color: 'var(--text-secondary)' }}>
            {bankDetails.banks.map((b) => (
              <p key={b.bank}>
                <strong>{b.bank}</strong> — {b.accountTitle} — Acc# {b.accountNumber} — IBAN {b.iban}
              </p>
            ))}
            <p className="text-xs mt-2">{bankDetails.instructions}</p>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center card-surface rounded-xl p-6">
        <p className="text-xl">Subtotal: <span style={{ color: 'var(--text-gold)' }}>Rs. {cartTotal.toLocaleString()}</span>{couponResult&&<span className="ml-3 text-sm">Discount: −Rs. {couponResult.discount.toLocaleString()}</span>}</p>
        <button onClick={placeOrder} disabled={placing} className="btn-primary">
          {placing ? 'Placing Order…' : 'Place Order'}
        </button>
      </div>
    </div>
  );
};

export default Checkout;
