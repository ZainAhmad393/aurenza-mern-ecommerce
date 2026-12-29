import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { sanitizeProductDisplayName } from '../utils/cataloguePlates';
import { getProductImageSrc } from '../utils/productImages';
import { computePkrOrderPricing } from '../utils/storeConfigHelpers';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const Cart = () => {
  const { cart, updateItem, removeItem, cartTotal, cartCount, packagingFee, giftOptions } = useCart();
  const { config } = useStoreConfig();
  const { formatPrice } = useCurrency();
  const items = cart?.items || [];
  const { remainingForFreeShipping: remaining, shippingFee, total: estimatedTotal } = computePkrOrderPricing({
    subtotal: cartTotal,
    packaging: giftOptions.packaging,
    config,
  });

  if (items.length === 0) {
    return (
      <Page>
        <EmptyState
          title="Your shopping bag is empty"
          text="Explore our hand-finished earrings, necklaces, bangles, and bridal suites."
          to="/collections"
          cta="Browse collection"
        />
      </Page>
    );
  }

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Shopping Bag"
        title={`Shopping Bag (${cartCount})`}
        text={
          remaining === 0
            ? 'Your order qualifies for free insured delivery across Pakistan.'
            : `Add ${formatPrice(remaining)} more for free nationwide delivery across Pakistan.`
        }
      />

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-8 items-start">
        <div className="divide-y hairline-rule card-surface px-5">
          {items.map((item) => {
            const product = item.product || {};
            const cleanName = sanitizeProductDisplayName(product.name);
            return (
              <div key={item._id} className="flex flex-wrap sm:flex-nowrap items-center gap-4 py-5 hairline-rule">
                <Link
                  to={`/product/${product.slug || ''}`}
                  className="w-[72px] h-[88px] shrink-0 overflow-hidden bag-drawer-thumb"
                >
                  <img
                    src={getProductImageSrc(product)}
                    alt={cleanName}
                    width="72"
                    height="88"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${product.slug || ''}`}
                    className="font-display text-xl hover:underline block truncate"
                  >
                    {cleanName}
                  </Link>
                  {item.variantSku && (
                    <p className="text-sm mt-0.5 ink-muted">Size: {item.variantSku}</p>
                  )}
                  <p className="text-sm font-semibold mt-1 text-[var(--color-primary-text)]">
                    {formatPrice(item.price)}
                  </p>
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <div className="qty-stepper">
                    <button
                      type="button"
                      onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 grid place-items-center"
                    >
                      <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateItem(item._id, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-9 h-9 grid place-items-center"
                    >
                      <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item._id)}
                    aria-label={`Remove ${cleanName}`}
                    className="w-10 h-10 rounded-full grid place-items-center text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-subtle)] bg-transparent border-0 cursor-pointer"
                  >
                    <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="card-surface p-6 space-y-5 sticky-summary">
          <h2 className="font-display text-2xl">Order Summary</h2>
          <div className="space-y-2.5 text-sm pb-4 border-b hairline-rule">
            <div className="flex justify-between">
              <span className="ink-soft">Subtotal</span>
              <span className="font-medium">{formatPrice(cartTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="ink-soft">Presentation</span>
              <span>
                {giftOptions.packaging === 'cedar_box'
                  ? `Cedar Gift Box (+${formatPrice(packagingFee)})`
                  : 'Cotton Pouch (Free)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="ink-soft">Delivery</span>
              <span>{shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee)}</span>
            </div>
          </div>

          <div className="flex justify-between items-baseline">
            <span className="text-base font-medium ink-soft">Total</span>
            <span className="font-display text-3xl text-[var(--color-primary-text)]">
              {formatPrice(estimatedTotal)}
            </span>
          </div>

          <Link to="/checkout" className="btn-primary w-full">
            <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Proceed to checkout</span>
            <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <p className="text-sm ink-muted text-center flex items-center justify-center gap-1.5">
            <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>Guest checkout supported · PKR COD &amp; Bank Transfer</span>
          </p>

          <Link to="/collections" className="btn-secondary w-full">
            Continue shopping
          </Link>
        </aside>
      </div>
    </Page>
  );
};

export default Cart;