import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Gift,
  Landmark,
  Lock,
  MessageCircle,
  PackageCheck,
  Tag,
  Truck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { sanitizeProductDisplayName } from '../utils/cataloguePlates';
import { getProductImageSrc } from '../utils/productImages';
import { saveGuestOrderReceipt } from '../utils/guestOrders';
import { computePkrOrderPricing } from '../utils/storeConfigHelpers';
import { openAtelierAgent } from '../utils/agentEvents';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const PAKISTAN_CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Sargodha',
  'Abbottabad',
];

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

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    province: '',
    postalCode: '',
  });
  const [touched, setTouched] = useState({});
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(() => Boolean(giftOptions.note));
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [bankDetails, setBankDetails] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [confirmedContact, setConfirmedContact] = useState('');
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
      if (saved?.province || saved?.postalCode) {
        setOptionalOpen(true);
      }
    }
  }, [user]);

  const items = cart?.items || [];

  const fieldErrors = useMemo(() => {
    const errs = {};
    if (!form.fullName.trim()) errs.fullName = 'Please enter your full name.';
    if (!user && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address for order updates.';
    }
    const digits = form.phone.replace(/\D+/g, '');
    if (digits.length < 10) {
      errs.phone = 'Enter a valid Pakistani mobile number (e.g. 0300 1234567).';
    }
    if (!form.city.trim()) errs.city = 'Select or enter your city.';
    if (!form.street.trim()) errs.street = 'Enter your house number, street, and sector.';
    return errs;
  }, [form, user]);

  const detailsComplete = Object.keys(fieldErrors).length === 0;
  const paymentReady = paymentMethod === 'cod' || paymentMethod === 'bank_transfer';

  const filteredCities = useMemo(() => {
    const q = form.city.trim().toLowerCase();
    if (!q) return PAKISTAN_CITIES;
    return PAKISTAN_CITIES.filter((c) => c.toLowerCase().includes(q));
  }, [form.city]);

  const deliveryEstimate = useMemo(() => {
    const city = form.city.trim().toLowerCase();
    if (city === 'lahore') return 'Estimated delivery: 1–2 working days in Lahore';
    if (city) return `Estimated delivery: 2–4 working days to ${form.city.trim()}`;
    return 'Estimated delivery: 2–4 working days nationwide';
  }, [form.city]);

  const discount = Number(couponResult?.discount || 0);
  const { shippingFee, total: estimatedTotal } = computePkrOrderPricing({
    subtotal: cartTotal,
    discount,
    packaging: giftOptions.packaging,
    config,
  });

  const studioWaDigits = String(config?.studioWhatsapp || '+923413651855').replace(/\D+/g, '');

  // Clean Order Confirmation Screen (Step 3)
  if (confirmedOrder) {
    const orderWaUrl = studioWaDigits
      ? `https://wa.me/${studioWaDigits}?text=${encodeURIComponent(
          `Assalam-o-Alaikum AURENZA! Confirming my order ${confirmedOrder.orderNumber} (${formatPrice(
            confirmedOrder.totalPrice
          )}) under ${confirmedOrder.shippingAddress?.fullName || confirmedContact}.`
        )}`
      : '';

    return (
      <Page narrow>
        <div className="checkout-stepper" aria-label="Checkout progress">
          <div className="checkout-step is-complete">
            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>1. Details</span>
          </div>
          <div className="checkout-step is-complete">
            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>2. Payment</span>
          </div>
          <div className="checkout-step is-active is-complete">
            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>3. Confirmed</span>
          </div>
        </div>

        <div className="paper-box p-6 md:p-10 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b hairline-rule">
            <div className="space-y-2">
              <span className="az-badge az-badge--primary">
                <PackageCheck size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Order received</span>
              </span>
              <h1 className="font-display text-3xl md:text-4xl">
                Thank you, {confirmedOrder.shippingAddress?.fullName || 'Guest'}
              </h1>
              <p className="text-base ink-soft">
                Order{' '}
                <strong className="text-[var(--color-primary-text)]">{confirmedOrder.orderNumber}</strong>{' '}
                has been recorded in Pakistani Rupees ({formatPrice(confirmedOrder.totalPrice)}).
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(confirmedOrder.orderNumber);
                  toast.success(`Copied ${confirmedOrder.orderNumber}`);
                } catch {
                  toast.error('Copy blocked by browser.');
                }
              }}
              className="btn-secondary btn-compact"
            >
              <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Copy {confirmedOrder.orderNumber}</span>
            </button>
          </div>

          {confirmedOrder.paymentMethod === 'bank_transfer' && bankDetails?.banks?.length > 0 && (
            <div className="p-5 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] space-y-2 text-sm">
              <p className="font-semibold text-[var(--color-primary-text)]">Bank Transfer Details</p>
              {bankDetails.banks.map((b) => (
                <p key={b.bank} className="ink-soft">
                  <strong>{b.bank}</strong> · {b.accountTitle} · Acc# {b.accountNumber} · IBAN{' '}
                  {b.iban}
                </p>
              ))}
              {bankDetails.instructions && <p className="ink-muted">{bankDetails.instructions}</p>}
            </div>
          )}

          <p className="text-sm ink-soft leading-relaxed">
            We have sent your order details to <strong>{confirmedContact}</strong>. You can also
            confirm or share your bank receipt directly with our Lahore team on WhatsApp.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={
                user
                  ? '/orders'
                  : `/track-order?order=${encodeURIComponent(
                      confirmedOrder.orderNumber
                    )}&contact=${encodeURIComponent(confirmedContact)}`
              }
              className="btn-primary"
            >
              <span>Track my order</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>

            {orderWaUrl && (
              <a
                href={orderWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                <MessageCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {confirmedOrder.paymentMethod === 'bank_transfer'
                    ? 'Send receipt on WhatsApp'
                    : 'Confirm on WhatsApp'}
                </span>
              </a>
            )}

            <Link to="/collections" className="btn-text">
              Continue shopping
            </Link>
          </div>
        </div>
      </Page>
    );
  }

  if (items.length === 0) {
    return (
      <Page>
        <EmptyState
          title="Your bag is empty"
          text="Add at least one piece to your bag before proceeding to checkout."
          to="/collections"
          cta="Browse collection"
        />
      </Page>
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const markTouched = (name) => setTouched((prev) => ({ ...prev, [name]: true }));

  const handlePaymentMethodChange = (method) => {
    if (method === 'easypaisa' || method === 'jazzcash') return;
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
      toast.success('Promo code applied.');
    } catch (err) {
      setCouponResult(null);
      toast.error(err.userMessage || 'Promo code is not valid.');
    }
  };

  const placeOrder = async () => {
    setTouched({
      fullName: true,
      email: true,
      phone: true,
      city: true,
      street: true,
    });

    if (!detailsComplete) {
      toast.error('Please check the highlighted delivery details.');
      return;
    }

    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = form.phone.trim();
    const cleanStreet = form.street.trim();
    const cleanCity = form.city.trim();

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
      setConfirmedContact(trackingContact);
      setConfirmedOrder(order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(err.response?.data?.message || err.userMessage || 'Could not place order.');
    } finally {
      setPlacing(false);
    }
  };

  const renderSummaryContents = () => (
    <>
      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
        {items.map((item) => {
          const cleanName = sanitizeProductDisplayName(item.product?.name);
          return (
            <div key={item._id} className="flex items-center gap-3 text-sm">
              <img
                src={getProductImageSrc(item.product)}
                alt={cleanName}
                width="48"
                height="56"
                className="w-12 h-14 object-cover shrink-0 bag-drawer-thumb"
              />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{cleanName}</p>
                <p className="text-sm ink-muted">
                  Qty {item.quantity}
                  {item.variantSku ? ` · ${item.variantSku}` : ''}
                </p>
              </div>
              <span className="font-medium text-[var(--color-ink)]">
                {formatPrice(Number(item.price || 0) * item.quantity)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t hairline-rule">
        <div className="flex gap-2">
          <input
            aria-label="Promo code"
            placeholder="Promo code"
            value={couponCode}
            onChange={(e) => {
              setCouponCode(e.target.value.toUpperCase());
              setCouponResult(null);
            }}
            className="min-w-0 flex-1 px-3.5 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={applyCoupon}
            disabled={!couponCode.trim()}
            className="btn-secondary btn-compact px-4"
          >
            Apply
          </button>
        </div>
        {couponResult && (
          <p className="mt-2 text-sm ink-green">
            {couponResult.code} applied (−{formatPrice(discount)})
          </p>
        )}
        {!couponResult && config.activeOfferCode && (
          <button
            type="button"
            onClick={() => setCouponCode(config.activeOfferCode)}
            className="mt-2 inline-flex items-center gap-1.5 text-sm text-[var(--color-primary-text)] underline cursor-pointer bg-transparent border-0 p-0"
          >
            <Tag size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>
              Apply studio code: <strong>{config.activeOfferCode}</strong>
            </span>
          </button>
        )}
      </div>

      <div className="space-y-2.5 text-sm pt-4 border-t hairline-rule">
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
          <span className="ink-soft">Insured courier</span>
          <span>{shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee)}</span>
        </div>
        <div className="flex justify-between items-baseline pt-3 border-t hairline-rule">
          <span className="text-base font-medium ink-soft">Total</span>
          <span className="font-display text-3xl text-[var(--color-primary-text)]">
            {formatPrice(estimatedTotal)}
          </span>
        </div>
        <p className="text-sm ink-muted flex items-center gap-1.5 pt-1">
          <Truck size={14} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
          <span>{deliveryEstimate}</span>
        </p>
      </div>
    </>
  );

  return (
    <Page className="pb-28 lg:pb-16">
      <PageHeader
        eyebrow="Guest or Member"
        title="Checkout"
        text="Complete your order in Pakistani Rupees (PKR) via Cash on Delivery or Bank Transfer."
      />

      {/* 3-Step Visual Progress Indicator */}
      <div className="checkout-stepper" aria-label="Checkout progress">
        <div className={`checkout-step ${detailsComplete ? 'is-complete' : 'is-active'}`}>
          {detailsComplete ? (
            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <span>1</span>
          )}
          <span>Details</span>
        </div>
        <div
          className={`checkout-step ${
            detailsComplete && paymentReady ? 'is-active is-complete' : detailsComplete ? 'is-active' : ''
          }`}
        >
          {detailsComplete && paymentReady ? (
            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <span>2</span>
          )}
          <span>Payment</span>
        </div>
        <div className="checkout-step">
          <span>3</span>
          <span>Confirm</span>
        </div>
      </div>

      {/* Mobile Collapsible Order Summary (<1024px) */}
      <div className="lg:hidden paper-box mb-6 overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((prev) => !prev)}
          aria-expanded={mobileSummaryOpen}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left bg-[var(--color-surface-subtle)] border-0 cursor-pointer"
        >
          <span className="text-sm font-medium inline-flex items-center gap-2 text-[var(--color-primary-text)]">
            <span>{mobileSummaryOpen ? 'Hide order summary' : `Show order summary (${items.length})`}</span>
            {mobileSummaryOpen ? (
              <ChevronUp size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
          </span>
          <span className="font-display text-xl font-semibold text-[var(--color-primary-text)]">
            {formatPrice(estimatedTotal)}
          </span>
        </button>
        {mobileSummaryOpen && (
          <div className="p-5 space-y-4 border-t hairline-rule">
            {renderSummaryContents()}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8 items-start">
        <div className="space-y-6">
          {/* 1. Delivery Details */}
          <section className="card-surface p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-2xl">Recipient &amp; Delivery Address</h2>
                <p className="text-sm ink-muted mt-0.5">
                  No sign-in required. Confirmations are sent by email and WhatsApp.
                </p>
              </div>
              {!user && (
                <Link to="/login" className="btn-text text-sm">
                  Sign in instead
                </Link>
              )}
            </div>

            {user?.addresses?.length > 0 && (
              <div className="mb-5">
                <label htmlFor="saved-address-select" className="block text-sm font-medium ink-soft mb-1.5">
                  Saved address
                </label>
                <select
                  id="saved-address-select"
                  className="w-full px-4 py-3 text-sm"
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
                  <option value="">Enter a new address</option>
                  {user.addresses.map((a, i) => (
                    <option key={a._id || i} value={a._id || a.label}>
                      {a.label || `Address ${i + 1}`} — {a.street}, {a.city}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-fullName" className="block text-sm font-medium ink-soft mb-1.5">
                  Full name
                </label>
                <input
                  id="chk-fullName"
                  name="fullName"
                  autoComplete="name"
                  placeholder="Ayesha Khan"
                  value={form.fullName}
                  onChange={handleChange}
                  onBlur={() => markTouched('fullName')}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
                {touched.fullName && fieldErrors.fullName && (
                  <p className="text-sm ink-oxblood mt-1">{fieldErrors.fullName}</p>
                )}
              </div>

              {!user && (
                <div>
                  <label htmlFor="chk-email" className="block text-sm font-medium ink-soft mb-1.5">
                    Email address
                  </label>
                  <input
                    id="chk-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="ayesha@example.com"
                    value={form.email}
                    onChange={handleChange}
                    onBlur={() => markTouched('email')}
                    required
                    className="w-full px-4 py-3 text-sm"
                  />
                  {touched.email && fieldErrors.email && (
                    <p className="text-sm ink-oxblood mt-1">{fieldErrors.email}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="chk-phone" className="block text-sm font-medium ink-soft mb-1.5">
                  Mobile / WhatsApp number
                </label>
                <input
                  id="chk-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0300 1234567"
                  value={form.phone}
                  onChange={handleChange}
                  onBlur={() => markTouched('phone')}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
                <p className="text-sm ink-muted mt-1">Format: 03XX XXXXXXX</p>
                {touched.phone && fieldErrors.phone && (
                  <p className="text-sm ink-oxblood mt-0.5">{fieldErrors.phone}</p>
                )}
              </div>

              <div className="relative">
                <label htmlFor="chk-city" className="block text-sm font-medium ink-soft mb-1.5">
                  City (Pakistan)
                </label>
                <input
                  id="chk-city"
                  name="city"
                  autoComplete="address-level2"
                  placeholder="Search Lahore, Karachi, Islamabad..."
                  value={form.city}
                  onFocus={() => setCityMenuOpen(true)}
                  onBlur={() => {
                    markTouched('city');
                    setTimeout(() => setCityMenuOpen(false), 140);
                  }}
                  onChange={(e) => {
                    handleChange(e);
                    setCityMenuOpen(true);
                  }}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
                {cityMenuOpen && filteredCities.length > 0 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-48 overflow-y-auto rounded-[var(--radius-card)] bg-[var(--color-surface)] border border-[var(--color-border-strong)] shadow-[var(--shadow-elevated)]">
                    {filteredCities.map((cityName) => (
                      <button
                        type="button"
                        key={cityName}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setForm((prev) => ({ ...prev, city: cityName }));
                          setCityMenuOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-[var(--color-surface-subtle)] bg-transparent border-0 cursor-pointer"
                      >
                        {cityName}
                      </button>
                    ))}
                  </div>
                )}
                {touched.city && fieldErrors.city && (
                  <p className="text-sm ink-oxblood mt-1">{fieldErrors.city}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label htmlFor="chk-street" className="block text-sm font-medium ink-soft mb-1.5">
                  Street address
                </label>
                <input
                  id="chk-street"
                  name="street"
                  autoComplete="street-address"
                  placeholder="House #, Street, Block / Phase"
                  value={form.street}
                  onChange={handleChange}
                  onBlur={() => markTouched('street')}
                  required
                  className="w-full px-4 py-3 text-sm"
                />
                {touched.street && fieldErrors.street && (
                  <p className="text-sm ink-oxblood mt-1">{fieldErrors.street}</p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t hairline-rule">
              <button
                type="button"
                onClick={() => setOptionalOpen((prev) => !prev)}
                className="btn-text text-sm"
              >
                {optionalOpen ? 'Hide optional delivery details' : 'Add province or postal code (optional)'}
              </button>

              {optionalOpen && (
                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label htmlFor="chk-province" className="block text-sm font-medium ink-soft mb-1.5">
                      Province
                    </label>
                    <input
                      id="chk-province"
                      name="province"
                      autoComplete="address-level1"
                      placeholder="Punjab / Sindh / KPK"
                      value={form.province}
                      onChange={handleChange}
                      className="w-full px-4 py-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-postalCode" className="block text-sm font-medium ink-soft mb-1.5">
                      Postal code
                    </label>
                    <input
                      id="chk-postalCode"
                      name="postalCode"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="54000"
                      value={form.postalCode}
                      onChange={handleChange}
                      className="w-full px-4 py-3 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 2. Payment Method Radio Cards */}
          <section className="card-surface p-6 md:p-8">
            <h2 className="font-display text-2xl mb-1 flex items-center gap-2">
              <Lock size={18} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
              <span>Payment Method</span>
            </h2>
            <p className="text-sm ink-muted mb-5">
              All orders are billed strictly in Pakistani Rupees (PKR).
            </p>

            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'cod'}
                onClick={() => handlePaymentMethodChange('cod')}
                className={`checkout-radio-card ${paymentMethod === 'cod' ? 'is-selected' : ''}`}
              >
                <Truck size={18} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">Cash on Delivery</p>
                  <p className="text-sm ink-muted mt-0.5">Pay courier on arrival</p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'bank_transfer'}
                onClick={() => handlePaymentMethodChange('bank_transfer')}
                className={`checkout-radio-card ${paymentMethod === 'bank_transfer' ? 'is-selected' : ''}`}
              >
                <Landmark size={18} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">Bank Transfer</p>
                  <p className="text-sm ink-muted mt-0.5">IBFT / Raast transfer</p>
                </div>
              </button>

              <button
                type="button"
                disabled
                className="checkout-radio-card"
                aria-label="EasyPaisa coming soon"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">EasyPaisa</p>
                  <p className="text-sm ink-muted mt-0.5">Coming soon</p>
                </div>
              </button>

              <button
                type="button"
                disabled
                className="checkout-radio-card"
                aria-label="JazzCash coming soon"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">JazzCash</p>
                  <p className="text-sm ink-muted mt-0.5">Coming soon</p>
                </div>
              </button>
            </div>

            {paymentMethod === 'bank_transfer' && bankDetails && (
              <div className="mt-4 p-4 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-sm space-y-2 ink-soft">
                {bankDetails.banks?.map((b) => (
                  <p key={b.bank}>
                    <strong>{b.bank}</strong> — {b.accountTitle} — Acc# {b.accountNumber} — IBAN {b.iban}
                  </p>
                ))}
                <p className="ink-muted">{bankDetails.instructions}</p>
                {studioWaDigits && (
                  <a
                    href={`https://wa.me/${studioWaDigits}?text=${encodeURIComponent(
                      `Assalam-o-Alaikum AURENZA! Sending my bank transfer receipt for checkout (${formatPrice(
                        estimatedTotal
                      )}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary btn-compact mt-1"
                  >
                    <MessageCircle size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>Send receipt on WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </section>

          {/* 3. Gift Wrapping Radio Cards */}
          <section className="card-surface p-6 md:p-8 space-y-4">
            <h2 className="font-display text-2xl flex items-center gap-2">
              <Gift size={18} strokeWidth={1.5} className="text-[var(--color-primary-text)]" aria-hidden="true" />
              <span>Presentation &amp; Gift Note</span>
            </h2>

            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Gift packaging">
              <button
                type="button"
                role="radio"
                aria-checked={giftOptions.packaging === 'cotton_pouch'}
                onClick={() => setGiftOptions({ packaging: 'cotton_pouch' })}
                className={`checkout-radio-card ${giftOptions.packaging === 'cotton_pouch' ? 'is-selected' : ''}`}
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">Unbleached Cotton Pouch</p>
                  <p className="text-sm ink-muted mt-0.5">Complimentary with every piece</p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={giftOptions.packaging === 'cedar_box'}
                onClick={() => setGiftOptions({ packaging: 'cedar_box' })}
                className={`checkout-radio-card ${giftOptions.packaging === 'cedar_box' ? 'is-selected' : ''}`}
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">Lahore Cedar Gift Box</p>
                  <p className="text-sm ink-muted mt-0.5">
                    Linen insert &amp; seal (+{formatPrice(cedarBoxFee)})
                  </p>
                </div>
              </button>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setNoteOpen((prev) => !prev)}
                className="btn-text text-sm"
              >
                {noteOpen ? 'Hide handwritten card note' : 'Add a handwritten gift card note (optional)'}
              </button>

              {noteOpen && (
                <div className="mt-3 space-y-3">
                  <textarea
                    id="checkout-gift-note"
                    rows={2}
                    maxLength={280}
                    value={giftOptions.note}
                    onChange={(e) => setGiftOptions({ note: e.target.value })}
                    placeholder="Write a warm dedication for the enclosed card..."
                    className="w-full px-4 py-3 text-sm"
                  />
                  <label className="flex items-center gap-2.5 text-sm ink-soft cursor-pointer">
                    <input
                      type="checkbox"
                      checked={giftOptions.hidePrice}
                      onChange={(e) => setGiftOptions({ hidePrice: e.target.checked })}
                    />
                    <span>Hide prices on printed packing slip</span>
                  </label>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Desktop Sticky 40% Order Summary */}
        <aside className="hidden lg:block card-surface p-6 space-y-5 sticky-summary">
          <h2 className="font-display text-2xl">Order Summary</h2>
          {renderSummaryContents()}
          <button
            type="button"
            onClick={placeOrder}
            disabled={placing}
            className="btn-primary w-full"
          >
            <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{placing ? 'Placing order...' : 'Place order'}</span>
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() =>
                openAtelierAgent({
                  prompt: 'I have a question before completing my AURENZA checkout.',
                })
              }
              className="btn-text text-sm inline-flex items-center gap-1.5"
            >
              <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Questions? Chat with our Lahore desk</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="lg:hidden checkout-mobile-bar">
        <div className="min-w-0">
          <p className="text-sm ink-muted">Total</p>
          <p className="font-display text-xl font-semibold text-[var(--color-primary-text)]">
            {formatPrice(estimatedTotal)}
          </p>
        </div>
        <button
          type="button"
          onClick={placeOrder}
          disabled={placing}
          className="btn-primary flex-1"
        >
          <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>{placing ? 'Placing order...' : 'Place order'}</span>
        </button>
      </div>
    </Page>
  );
};

export default Checkout;