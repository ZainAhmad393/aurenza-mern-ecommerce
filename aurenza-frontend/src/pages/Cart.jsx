import { Link } from 'react-router-dom';
import { FiTrash2, FiPlus, FiMinus, FiArrowRight } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { getProductImageSrc } from '../utils/productImages';
import { Page, PageHeader, EmptyState } from '../components/ui/Primitives';

const FREE_SHIPPING_THRESHOLD = 5000;

const Cart = () => {
  const { cart, updateItem, removeItem, cartTotal, cartCount } = useCart();
  const items = cart?.items || [];
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartTotal);

  if (items.length === 0) {
    return (
      <Page>
        <EmptyState
          title="Your shopping bag is empty"
          text="Explore our handcrafted earrings, necklaces, bangles and occasion sets."
          to="/collections"
          cta="Continue shopping"
        />
      </Page>
    );
  }

  return (
    <Page narrow>
      <PageHeader
        eyebrow="Your Selection"
        title={`Shopping Bag (${cartCount})`}
        text={
          remaining === 0
            ? 'Your order qualifies for complimentary gift packaging and delivery.'
            : `Add Rs. ${remaining.toLocaleString('en-PK')} more for complimentary delivery across Pakistan.`
        }
      />

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-8 items-start">
        <div className="divide-y card-surface px-5" style={{ borderColor: 'var(--border-subtle)' }}>
          {items.map((item) => {
            const product = item.product || {};
            return (
              <div key={item._id} className="flex items-center gap-4 py-5" style={{ borderColor: 'var(--border-subtle)' }}>
                <Link
                  to={`/product/${product.slug || ''}`}
                  className="w-20 aspect-[4/5] shrink-0 overflow-hidden"
                  style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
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
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Variant: {item.variantSku}
                    </p>
                  )}
                  <p className="text-sm font-medium mt-1" style={{ color: 'var(--text-gold)' }}>
                    Rs. {Number(item.price || 0).toLocaleString('en-PK')}
                  </p>
                </div>

                <div className="flex items-center" style={{ border: '1px solid var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                    aria-label="Decrease quantity"
                    className="w-8 h-8 grid place-items-center"
                  >
                    <FiMinus size={12} />
                  </button>
                  <span className="w-8 text-center text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateItem(item._id, item.quantity + 1)}
                    aria-label="Increase quantity"
                    className="w-8 h-8 grid place-items-center"
                  >
                    <FiPlus size={12} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item._id)}
                  aria-label="Remove item"
                  className="p-2 opacity-60 hover:opacity-100"
                >
                  <FiTrash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>

        <aside className="card-surface p-6 space-y-5 sticky" style={{ top: 'calc(var(--nav-h, 96px) + 20px)' }}>
          <h2 className="font-display text-2xl">Order Summary</h2>
          <div className="space-y-2.5 text-sm pb-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
              <span className="font-medium">Rs. {cartTotal.toLocaleString('en-PK')}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Delivery</span>
              <span>{remaining === 0 ? 'Complimentary' : 'Calculated at checkout'}</span>
            </div>
          </div>

          <div className="flex justify-between items-baseline">
            <span className="text-xs uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
              Estimated Total
            </span>
            <span className="font-display text-3xl">
              Rs. {cartTotal.toLocaleString('en-PK')}
            </span>
          </div>

          <Link to="/checkout" className="btn-primary w-full">
            Proceed to Checkout <FiArrowRight size={14} />
          </Link>
          <Link to="/collections" className="btn-outline w-full">
            Continue Shopping
          </Link>
        </aside>
      </div>
    </Page>
  );
};

export default Cart;