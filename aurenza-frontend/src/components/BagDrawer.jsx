import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiMinus, FiPlus, FiShoppingBag, FiTrash2, FiX } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { getProductImageSrc } from '../utils/productImages';

const FREE_SHIPPING_THRESHOLD = 5000;

const BagDrawer = () => {
  const { cart, drawerOpen, closeDrawer, updateItem, removeItem, cartTotal, cartCount } = useCart();
  const navigate = useNavigate();
  const items = cart?.items || [];
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartTotal);
  const progress = Math.min(100, Math.round((cartTotal / FREE_SHIPPING_THRESHOLD) * 100));

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, closeDrawer]);

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={closeDrawer}
            className="az-backdrop"
            aria-hidden="true"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="az-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
          >
            <div
              className="flex items-center justify-between px-6 py-5"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div>
                <p className="label-caps">Your Selection</p>
                <h2 className="font-display text-2xl leading-none mt-1">
                  Shopping Bag ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close bag"
                className="az-icon-button"
              >
                <FiX size={20} />
              </button>
            </div>

            {items.length > 0 && (
              <div
                className="px-6 py-3 text-xs"
                style={{
                  background: 'var(--bg-secondary)',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <p className="mb-2" style={{ color: 'var(--text-secondary)' }}>
                  {remaining === 0
                    ? 'You unlocked complimentary delivery across Pakistan.'
                    : `Add Rs. ${remaining.toLocaleString('en-PK')} more for complimentary gift packaging & delivery.`}
                </p>
                <div
                  className="h-1 w-full overflow-hidden"
                  style={{ background: 'var(--bg-tertiary)' }}
                >
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${progress}%`,
                      background: 'var(--champagne-gold)',
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
                    style={{ border: '1px solid var(--border-gold)', color: 'var(--text-gold)' }}
                  >
                    <FiShoppingBag size={20} />
                  </div>
                  <p className="font-display text-2xl mb-1">Your bag is empty</p>
                  <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
                    Explore our handcrafted pieces for everyday elegance and celebrations.
                  </p>
                  <Link
                    to="/collections"
                    onClick={closeDrawer}
                    className="btn-primary"
                  >
                    Explore collection
                  </Link>
                </div>
              ) : (
                items.map((item) => {
                  const product = item.product || {};
                  return (
                    <div
                      key={item._id}
                      className="flex gap-4 py-4"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <Link
                        to={`/product/${product.slug || ''}`}
                        onClick={closeDrawer}
                        className="w-20 aspect-[4/5] shrink-0 overflow-hidden"
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <img
                          src={getProductImageSrc(product)}
                          alt={product.name || 'Jewellery piece'}
                          className="w-full h-full object-cover"
                        />
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/product/${product.slug || ''}`}
                            onClick={closeDrawer}
                            className="text-sm font-medium leading-snug hover:underline truncate"
                          >
                            {product.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item._id)}
                            aria-label={`Remove ${product.name}`}
                            className="p-1 opacity-60 hover:opacity-100"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>

                        {item.variantSku && (
                          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            Variant: {item.variantSku}
                          </p>
                        )}

                        <p className="text-sm font-semibold mt-1">
                          Rs. {Number(item.price || 0).toLocaleString('en-PK')}
                        </p>

                        <div className="mt-auto pt-2 flex items-center justify-between">
                          <div
                            className="inline-flex items-center"
                            style={{ border: '1px solid var(--border-subtle)' }}
                          >
                            <button
                              type="button"
                              onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                              aria-label="Decrease quantity"
                              className="w-7 h-7 grid place-items-center hover:bg-bg-secondary"
                            >
                              <FiMinus size={11} />
                            </button>
                            <span className="w-7 text-center text-xs font-medium">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItem(item._id, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="w-7 h-7 grid place-items-center hover:bg-bg-secondary"
                            >
                              <FiPlus size={11} />
                            </button>
                          </div>

                          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                            Rs. {(Number(item.price || 0) * item.quantity).toLocaleString('en-PK')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {items.length > 0 && (
              <div
                className="p-6 space-y-3"
                style={{
                  background: 'var(--bg-secondary)',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                    Subtotal
                  </span>
                  <span className="font-display text-2xl font-medium">
                    Rs. {cartTotal.toLocaleString('en-PK')}
                  </span>
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Coupons and shipping confirmed at checkout.
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      navigate('/cart');
                    }}
                    className="btn-outline w-full"
                  >
                    View bag
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      navigate('/checkout');
                    }}
                    className="btn-primary w-full"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default BagDrawer;