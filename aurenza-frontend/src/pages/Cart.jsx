import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Minus, Plus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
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
          text="Browse our numbered plates of earrings, necklaces, bangles, and occasion suites."
          to="/collections"
          cta="Browse plates"
        />
      </Page>
    );
  }

  return (
    <Page narrow>
      <PageHeader
        title={`Shopping Bag (${cartCount})`}
        text={
          remaining === 0
            ? 'Your order qualifies for complimentary insured delivery across Pakistan.'
            : `Add ${formatPrice(remaining)} more for complimentary nationwide delivery across Pakistan.`
        }
      />

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-8 items-start">
        <div className="divide-y hairline-rule card-surface px-5">
          {items.map((item) => {
            const product = item.product || {};
            return (
              <div key={item._id} className="flex items-center gap-4 py-5 hairline-rule">
                <Link
                  to={`/product/${product.slug || ''}`}
                  className="w-20 aspect-[4/5] shrink-0 overflow-hidden bag-drawer-thumb"
                >
                  <img
                    src={getProductImageSrc(product)}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <Link to={`/product/${product.slug || ''}`} className="font-display text-xl hover:underline block truncate">
                    {product.name}
                  </Link>
                  {item.variantSku && (
                    <p className="text-xs mt-0.5 ink-muted">
                      Fit: {item.variantSku}
                    </p>
                  )}
                  <p className="text-sm font-medium mt-1 ink-brass">
                    {formatPrice(item.price)}
                  </p>
                </div>

                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                    aria-label="Decrease quantity"
                    className="w-8 h-8 grid place-items-center"
                  >
                    <Minus size={13} strokeWidth={1.5} />
                  </button>
                  <span className="w-8 text-center text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateItem(item._id, item.quantity + 1)}
                    aria-label="Increase quantity"
                    className="w-8 h-8 grid place-items-center"
                  >
                    <Plus size={13} strokeWidth={1.5} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item._id)}
                  aria-label="Remove item"
                  className="text-xs font-medium ink-oxblood hover:underline p-2 bg-transparent border-0 cursor-pointer"
                >
                  Remove
                </button>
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
            <span className="text-sm font-medium ink-soft">
              Estimated Total
            </span>
            <span className="font-display text-3xl">
              {formatPrice(estimatedTotal)}
            </span>
          </div>

          <Link to="/checkout" className="btn-primary w-full">
            <Lock size={15} strokeWidth={1.5} />
            Express Checkout
            <ArrowRight size={15} strokeWidth={1.5} />
          </Link>
          <p className="text-xs ink-muted text-center flex items-center justify-center gap-1.5">
            <Lock size={12} strokeWidth={1.5} />
            <span>No account required — pay via COD or Bank Transfer in PKR.</span>
          </p>
          <Link to="/collections" className="btn-secondary w-full">
            Continue Shopping
          </Link>
        </aside>
      </div>
    </Page>
  );
};

export default Cart;