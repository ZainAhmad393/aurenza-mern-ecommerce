import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Gift, Landmark, Lock, Sparkles, Tag, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { getProductImageSrc } from '../utils/productImages';
import { saveGuestOrderReceipt } from '../utils/guestOrders';
import { computePkrOrderPricing } from '../utils/storeConfigHelpers';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const Checkout = () => {
  const {
    cart,
    cartTotal,
    packagingFee,
    cedarBoxFee,
    giftOptions,
    setGiftOptions,
    resetGiftOptions,
    fetchCart,
    clearGuestCart,
  } = useCart();
  const { config } = useStoreConfig();
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    province: '',
    postalCode: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [bankDetails, setBankDetails] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [checkoutKey] = useState(
    () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  );

  useEffect(() => {
    const saved = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0];
    if (saved || user) {
      setForm((prev) => ({
        ...prev,
        fullName: saved?.fullName || user?.name || prev.fullName,
        email: user?.email || prev.email,
        phone: saved?.phone || prev.phone,
        street: saved?.street || prev.street,
        city: saved?.city || prev.city,
        province: saved?.province || prev.province,
        postalCode: saved?.postalCode || prev.postalCode,
      }));
    }
  }, [user]);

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

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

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
    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = form.phone.trim();
    const cleanStreet = form.street.trim();
    const cleanCity = form.city.trim();

    if (!cleanName || !cleanPhone || !cleanStreet || !cleanCity) {
      return toast.error('Please fill in your name, phone number, street address, and city.');
    }
    if (!user && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return toast.error('Please enter a valid email address so we can generate your tracking receipt.');
    }
    if (paymentMethod === 'easypaisa' || paymentMethod === 'jazzcash') {
      return toast.error(
        `${paymentMethod === 'easypaisa' ? 'EasyPaisa' : 'JazzCash'} online payment is not configured yet. Please choose Cash on Delivery or Bank Transfer.`
      );
    }

    setPlacing(true);
    try {
      let order;
      const shippingPayload = {
        fullName: cleanName,
        phone: cleanPhone,
        street: cleanStreet,
        city: cleanCity,
        province: form.province.trim(),
        postalCode: form.postalCode.trim(),
      };
      const giftPayload = {
        giftPackaging: giftOptions.packaging,
        giftNote: giftOptions.note.trim(),
        hideGiftPrice: giftOptions.hidePrice,
      };

      if (user) {
        const { data } = await api.post(
          '/orders',
          { shippingAddress: shippingPayload, paymentMethod, couponCode: couponResult?.code, ...giftPayload },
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
            shippingAddress: shippingPayload,
            paymentMethod,
            guestName: cleanName,
            guestEmail: cleanEmail,
            guestPhone: cleanPhone,
            couponCode: couponResult?.code,
            ...giftPayload,
          },
          { headers: { 'Idempotency-Key': checkoutKey } }
        );
        order = data;
        clearGuestCart();
      }

      const trackingContact = user?.email || cleanEmail || cleanPhone;
      saveGuestOrderReceipt(order, trackingContact);
      resetGiftOptions();
      toast.success(`Order ${order.orderNumber} placed — confirm via email or WhatsApp!`);

      if (user) {
        navigate('/orders');
      } else {
        navigate(
          `/track-order?order=${encodeURIComponent(order.orderNumber)}&contact=${encodeURIComponent(trackingContact)}`
        );
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.userMessage || 'Could not place order.');
    } finally {
      setPlacing(false);
    }
  };

  const discount = Number(couponResult?.discount || 0);
  const { shippingFee, total: estimatedTotal } = computePkrOrderPricing({
    subtotal: cartTotal,
    discount,
    packaging: giftOptions.packaging,
    config,
  });

  return (
    <Page>
      <PageHeader
        title="Checkout"
        text="Order seamlessly in Pakistani Rupees (PKR) without creating an account."
      />

      {!user && (
        <div className="paper-box px-5 py-3.5 mb-7 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="ink-soft inline-flex items-center gap-2">
            <Sparkles size={15} strokeWidth={1.5} className="ink-brass shrink-0" />
            <span>
              <strong>Guest Checkout Active</strong> — No sign-in required. Email &amp; WhatsApp confirmation sent upon placement.
            </span>
          </span>
          <Link to="/login" className="text-xs font-semibold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1">
            Have an account? Sign in <ArrowRight size={13} strokeWidth={1.5} />
          </Link>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-8 items-start">
        <div className="space-y-6">
          <section className="card-surface p-6">
            <h2 className="font-display text-2xl mb-1">Recipient &amp; Delivery Address</h2>
            <p className="text-xs ink-muted mb-5">
              Enter your contact and parcel delivery address once below.
            </p>

            {user?.addresses?.length > 0 && (
              <label className="mb-4 block text-xs font-medium ink-soft">
                Use a saved address
                <select
                  className="mt-2 w-full px-4 py-3 text-sm"
                  defaultValue=""
                  onChange={(e) => {
                    const a = user.addresses.find((x) => (x._id || x.label) === e.target.value);
                    if (a) {
                      setForm((prev) => ({
                        ...prev,
                        fullName: a.fullName || prev.fullName,
                        phone: a.phone || prev.phone,
                        street: a.street || '',
                        city: a.city || '',
                        province: a.province || '',
                        postalCode: a.postalCode || '',
                      }));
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
              <div>
                <label htmlFor="chk-fullName" className="block text-xs font-medium ink-soft mb-1.5">Full Name *</label>
                <input
                  id="chk-fullName"
                  name="fullName"
                  placeholder="Ayesha Khan"
                  value={form.fullName}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
              </div>

              {!user ? (
                <div>
                  <label htmlFor="chk-email" className="block text-xs font-medium ink-soft mb-1.5">Email Address *</label>
                  <input
                    id="chk-email"
                    name="email"
                    type="email"
                    placeholder="ayesha@example.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium ink-soft mb-1.5">Phone Number *</label>
                  <input
                    id="chk-phone"
                    name="phone"
                    placeholder="0300 1234567"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 text-sm"
                  />
                </div>
              )}

              {!user && (
                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium ink-soft mb-1.5">Mobile / WhatsApp Number *</label>
                  <input
                    id="chk-phone"
                    name="phone"
                    placeholder="0300 1234567"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 text-sm"
                  />
                </div>
              )}

              <div className={!user ? '' : 'md:col-span-2'}>
                <label htmlFor="chk-city" className="block text-xs font-medium ink-soft mb-1.5">City *</label>
                <input
                  id="chk-city"
                  name="city"
                  placeholder="Lahore / Karachi / Islamabad"
                  value={form.city}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="chk-street" className="block text-xs font-medium ink-soft mb-1.5">Street Address *</label>
                <input
                  id="chk-street"
                  name="street"
                  placeholder="House #, Street, Sector / Phase"
                  value={form.street}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="chk-province" className="block text-xs font-medium ink-soft mb-1.5">Province (Optional)</label>
                <input
                  id="chk-province"
                  name="province"
                  placeholder="Punjab / Sindh / KPK"
                  value={form.province}
                  onChange={handleChange}
                  className="w-full px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="chk-postalCode" className="block text-xs font-medium ink-soft mb-1.5">Postal Code (Optional)</label>
                <input
                  id="chk-postalCode"
                  name="postalCode"
                  placeholder="54000"
                  value={form.postalCode}
                  onChange={handleChange}
                  className="w-full px-4 py-3 text-sm"
                />
              </div>
            </div>
          </section>

          <section className="card-surface p-6">
            <h2 className="font-display text-2xl mb-4 flex items-center gap-2">
              <Lock size={18} strokeWidth={1.5} className="ink-brass" />
              Payment Method (PKR Only)
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'cod', label: 'Cash on Delivery', Icon: Truck },
                { key: 'bank_transfer', label: 'Bank Transfer', Icon: Landmark },
                { key: 'easypaisa', label: 'EasyPaisa (Soon)', Icon: null },
                { key: 'jazzcash', label: 'JazzCash (Soon)', Icon: null },
              ].map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => handlePaymentMethodChange(m.key)}
                  className={paymentMethod === m.key ? 'btn-primary' : 'btn-secondary'}
                >
                  {m.Icon && <m.Icon size={15} strokeWidth={1.5} />}
                  {m.label}
                </button>
              ))}
            </div>

            <p className="text-xs ink-muted mt-3 flex items-center gap-1.5">
              <Lock size={12} strokeWidth={1.5} />
              All orders are billed strictly in Pakistani Rupees (PKR / Rs.).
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
            <h2 className="font-display text-2xl flex items-center gap-2">
              <Gift size={18} strokeWidth={1.5} className="ink-brass" />
              Gift Wrapping &amp; Note
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-selected={giftOptions.packaging === 'cotton_pouch'}
                onClick={() => setGiftOptions({ packaging: 'cotton_pouch' })}
                className="chip text-left px-4 py-3"
              >
                <span className="block text-sm font-medium">Unbleached Cotton Pouch</span>
                <span className="block text-xs opacity-80">Complimentary with every piece</span>
              </button>
              <button
                type="button"
                aria-selected={giftOptions.packaging === 'cedar_box'}
                onClick={() => setGiftOptions({ packaging: 'cedar_box' })}
                className="chip text-left px-4 py-3"
              >
                <span className="block text-sm font-medium">Lahore Cedar Gift Box</span>
                <span className="block text-xs opacity-80">
                  Linen insert + wax seal (+{formatPrice(cedarBoxFee)})
                </span>
              </button>
            </div>

            <div>
              <label htmlFor="checkout-gift-note" className="block text-xs font-medium ink-soft mb-1.5">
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
                placeholder="Discount code (e.g. AURENZA10)"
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
                className="btn-secondary px-4"
              >
                Apply
              </button>
            </div>
            {couponResult && (
              <p className="mt-2 text-xs ink-green">
                {couponResult.code} applied (−{formatPrice(discount)})
              </p>
            )}
            {!couponResult && config.activeOfferCode && (
              <button
                type="button"
                onClick={() => setCouponCode(config.activeOfferCode)}
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--color-primary)] underline cursor-pointer bg-transparent border-0 p-0"
              >
                <Tag size={12} strokeWidth={1.5} />
                <span>Use active code: <strong>{config.activeOfferCode}</strong></span>
              </button>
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
            <div className="flex justify-between">
              <span className="ink-soft">Pakistan Courier</span>
              <span>{shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t hairline-rule">
              <span className="text-sm font-medium ink-soft">
                Total Payable
              </span>
              <span className="font-display text-3xl text-[var(--color-primary)]">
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
            <Lock size={15} strokeWidth={1.5} />
            {placing ? 'Placing Order…' : 'Place Order'}
            <ArrowRight size={15} strokeWidth={1.5} />
          </button>
        </aside>
      </div>
    </Page>
  );
};

export default Checkout;