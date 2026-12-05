import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { getPlateSpecimen } from '../utils/cataloguePlates';
import { getProductImageSrc } from '../utils/productImages';
import { ATELIER_EASE, drawerSlideTransition } from '../utils/motionPresets';

const FREE_SHIPPING_THRESHOLD = 8000;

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
            key="bag-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: ATELIER_EASE }}
            onClick={closeDrawer}
            className="az-backdrop"
            aria-hidden="true"
          />

          <motion.aside
            key="bag-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={drawerSlideTransition}
            className="bag-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Workshop bag"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b bag-drawer-head">
              <div>
                <p className="specimen-stamp">Parcel ledger</p>
                <h2 className="font-display text-2xl leading-none mt-1">
                  Your bag ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close bag"
                className="atelier-action-btn"
              >
                Close
              </button>
            </div>

            {items.length > 0 && (
              <div className="px-6 py-3 text-xs border-b bag-drawer-head">
                <p className="mb-2 ink-soft">
                  {remaining === 0
                    ? 'Free parcel post unlocked across Pakistan.'
                    : `Add Rs. ${remaining.toLocaleString('en-PK')} more for free nationwide parcel post.`}
                </p>
                <progress
                  className="catalogue-progress"
                  value={progress}
                  max={100}
                  aria-label="Free shipping progress"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-2">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <p className="specimen-stamp mb-2">Empty tray</p>
                  <p className="font-display text-2xl mb-2">Your parcel bag is empty.</p>
                  <p className="text-sm mb-6 max-w-xs ink-muted">
                    Browse the numbered plates and place a piece on your tray to begin.
                  </p>
                  <Link
                    to="/collections"
                    onClick={closeDrawer}
                    className="btn-primary"
                  >
                    Open catalogue
                  </Link>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((item, idx) => {
                    const product = item.product || {};
                    const specimen = getPlateSpecimen(product, idx);
                    return (
                      <motion.div
                        key={item._id}
                        layout
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 24 }}
                        transition={{ duration: 0.25, ease: ATELIER_EASE }}
                        className="flex gap-4 py-4 bag-drawer-item"
                      >
                        <Link
                          to={`/product/${product.slug || ''}`}
                          onClick={closeDrawer}
                          className="w-20 aspect-[4/5] shrink-0 overflow-hidden bag-drawer-thumb"
                        >
                          <img
                            src={getProductImageSrc(product)}
                            alt={specimen.title}
                            width="80"
                            height="100"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </Link>

                        <div className="flex-1 min-w-0 flex flex-col">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/product/${product.slug || ''}`}
                              onClick={closeDrawer}
                              className="font-display text-lg leading-snug hover:underline truncate"
                            >
                              {specimen.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeItem(item._id)}
                              aria-label={`Remove ${specimen.title}`}
                              className="text-xs uppercase tracking-[0.12em] ink-oxblood"
                            >
                              Remove
                            </button>
                          </div>

                          {item.variantSku && (
                            <p className="text-xs mt-0.5 ink-muted">
                              Fit: {item.variantSku}
                            </p>
                          )}

                          <p className="text-sm font-medium mt-1">
                            Rs. {Number(item.price || 0).toLocaleString('en-PK')}
                          </p>

                          <div className="mt-auto pt-2 flex items-center justify-between">
                            <div className="qty-stepper">
                              <button
                                type="button"
                                onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                                aria-label="Decrease quantity"
                                className="w-8 h-8 grid place-items-center"
                              >
                                −
                              </button>
                              <span className="w-7 text-center text-xs font-medium">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateItem(item._id, item.quantity + 1)}
                                aria-label="Increase quantity"
                                className="w-8 h-8 grid place-items-center"
                              >
                                +
                              </button>
                            </div>

                            <span className="text-xs font-medium ink-soft">
                              Rs. {(Number(item.price || 0) * item.quantity).toLocaleString('en-PK')}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 space-y-3 border-t bag-drawer-foot">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-[0.16em] ink-soft">
                    Subtotal
                  </span>
                  <span className="font-display text-2xl font-medium">
                    Rs. {cartTotal.toLocaleString('en-PK')}
                  </span>
                </div>
                <p className="text-xs ink-muted">
                  Cotton pouch wrapping and COD check confirmed at checkout.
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