import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { CEDAR_BOX_FEE, useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { getProductImageSrc } from '../utils/productImages';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const Checkout = () => {
  const {
    cart,
    cartTotal,
    packagingFee,
    giftOptions,
    setGiftOptions,
    resetGiftOptions,
    fetchCart,
    clearGuestCart,
    isGuestCart,
  } = useCart();
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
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
      const giftPayload = {
        giftPackaging: giftOptions.packaging,
        giftNote: giftOptions.note.trim(),
        hideGiftPrice: giftOptions.hidePrice,
      };
      if (user) {
        const { data } = await api.post(
          '/orders',
          { shippingAddress: form, paymentMethod, couponCode: couponResult?.code, ...giftPayload },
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
            ...giftPayload,
          },
          { headers: { 'Idempotency-Key': checkoutKey } }
        );
        order = data;
        clearGuestCart();
      }
      resetGiftOptions();
      toast.success(`Order ${order.orderNumber} placed!`);
      navigate(user ? '/orders' : '/track-order');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not place order.');
    } finally {
      setPlacing(false);
    }
  };

  const discount = Number(couponResult?.discount || 0);
  const estimatedTotal = Math.max(0, cartTotal + packagingFee - discount);

  return (
    <Page>
      <PageHeader eyebrow="Parcel Dispatch" title="Checkout" />

      {!user && !dismissedLoginPrompt && (
        <div className="catalogue-alert-brass p-5 mb-8 flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="font-display text-xl">Have an Aurenza account?</p>
            <p className="text-sm ink-soft">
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
              <label className="mb-4 block text-xs font-medium ink-soft">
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

            <p className="text-xs ink-muted mt-3">
              All payments are processed strictly in PKR (Pakistani Rupees).
            </p>

            {paymentMethod === 'bank_transfer' && bankDetails && (
              <div className="mt-4 p-4 text-sm space-y-2 paper-box ink-soft">
                {bankDetails.banks?.map((b) => (
                  <p key={b.bank}>
                    <strong>{b.bank}</strong> — {b.accountTitle} — Acc# {b.accountNumber} — IBAN {b.iban}
                  </p>
                ))}
                <p className="text-xs">{bankDetails.instructions}</p>
              </div>
            )}
          </section>

          <section className="card-surface p-6 space-y-4">
            <h2 className="font-display text-2xl">Gift Wrapping &amp; Note</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-selected={giftOptions.packaging === 'cotton_pouch'}
                onClick={() => setGiftOptions({ packaging: 'cotton_pouch' })}
                className="chip text-left px-4 py-3"
              >
                <span className="block text-sm font-medium">Unbleached Cotton Pouch</span>
                <span className="block text-xs opacity-80">Complimentary with every plate</span>
              </button>
              <button
                type="button"
                aria-selected={giftOptions.packaging === 'cedar_box'}
                onClick={() => setGiftOptions({ packaging: 'cedar_box' })}
                className="chip text-left px-4 py-3"
              >
                <span className="block text-sm font-medium">Lahore Cedar Gift Box</span>
                <span className="block text-xs opacity-80">
                  Linen insert + wax seal (+{formatPrice(CEDAR_BOX_FEE)})
                </span>
              </button>
            </div>

            <div>
              <label htmlFor="checkout-gift-note" className="block label-caps mb-1.5">
                Handwritten Card Note (Optional)
              </label>
              <textarea
                id="checkout-gift-note"
                rows={2}
                maxLength={280}
                value={giftOptions.note}
                onChange={(e) => setGiftOptions({ note: e.target.value })}
                placeholder="Write a personal dedication for the enclosed card…"
                className="w-full px-4 py-3 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm ink-soft cursor-pointer">
              <input
                type="checkbox"
                checked={giftOptions.hidePrice}
                onChange={(e) => setGiftOptions({ hidePrice: e.target.checked })}
              />
              <span>Hide prices on the printed parcel packing slip (gifting)</span>
            </label>
          </section>
        </div>

        <aside className="card-surface p-6 space-y-5 sticky-summary">
          <h2 className="font-display text-2xl">Order Summary</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item._id} className="flex items-center gap-3 text-sm">
                <img
                  src={getProductImageSrc(item.product)}
                  alt={item.product?.name}
                  className="w-12 h-14 object-cover shrink-0 bag-drawer-thumb"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item.product?.name}</p>
                  <p className="text-xs ink-muted">
                    Qty {item.quantity}{item.variantSku ? ` · ${item.variantSku}` : ''}
                  </p>
                </div>
                <span className="font-medium">
                  {formatPrice(Number(item.price || 0) * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t hairline-rule">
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
              <p className="mt-2 text-xs ink-green">
                {couponResult.code} applied (−{formatPrice(discount)})
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm pt-4 border-t hairline-rule">
            <div className="flex justify-between">
              <span className="ink-soft">Subtotal</span>
              <span>{formatPrice(cartTotal)}</span>
            </div>
            {packagingFee > 0 && (
              <div className="flex justify-between">
                <span className="ink-soft">Cedar gift box</span>
                <span>+{formatPrice(packagingFee)}</span>
              </div>
            )}
            {discount > 0 && (
              <div className="flex justify-between ink-green">
                <span>Discount</span>
                <span>−{formatPrice(discount)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t hairline-rule">
              <span className="text-sm font-medium ink-soft">
                Estimated Total
              </span>
              <span className="font-display text-3xl">
                {formatPrice(estimatedTotal)}
              </span>
            </div>
            <p className="text-xs ink-muted pt-1">
              Total payable strictly in Pakistani Rupees (PKR).
            </p>
          </div>

          <button
            type="button"
            onClick={placeOrder}
            disabled={placing}
            className="btn-primary w-full"
          >
            {placing ? 'Placing Order…' : 'Place Order'}
          </button>
        </aside>
      </div>
    </Page>
  );
};

export default Checkout;