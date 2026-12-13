import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Lock, Minus, Plus, ShoppingBag, Truck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { getPlateSpecimen } from '../utils/cataloguePlates';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch } from '../utils/apiCache';
import { computePkrOrderPricing } from '../utils/storeConfigHelpers';
import { ATELIER_EASE, drawerSlideTransition } from '../utils/motionPresets';

const BagDrawer = () => {
  const {
    cart,
    drawerOpen,
    closeDrawer,
    addToCart,
    updateItem,
    removeItem,
    cartTotal,
    cartCount,
    packagingFee,
    cedarBoxFee,
    giftOptions,
    setGiftOptions,
  } = useCart();
  const { config } = useStoreConfig();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();

  const [upsells, setUpsells] = useState([]);
  const [giftPanelOpen, setGiftPanelOpen] = useState(false);
  const [addingUpsellId, setAddingUpsellId] = useState('');

  const items = cart?.items || [];
  const totalWithPackaging = cartTotal + packagingFee;
  const pricing = computePkrOrderPricing({
    subtotal: cartTotal,
    packaging: giftOptions.packaging,
    config,
  });
  const remaining = pricing.remainingForFreeShipping;
  const progress = pricing.shippingProgress;

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, closeDrawer]);

  useEffect(() => {
    if (!drawerOpen || upsells.length > 0) return;
    cachedFetch('products:all', () => api.get('/products').then((res) => res.data))
      .then((data) => {
        const list = normalizeApiList(data);
        const featured = list.filter((p) => p?.isFeatured);
        setUpsells((featured.length ? featured : list).slice(0, 6));
      })
      .catch(() => {});
  }, [drawerOpen, upsells.length]);

  const companionPlates = useMemo(() => {
    const inBagIds = new Set(
      items.map((item) => String(item.product?._id || item.product || ''))
    );
    return upsells
      .filter((p) => {
        if (!p?._id || inBagIds.has(String(p._id))) return false;
        const activeVars = (p.variants || []).filter((v) => v.isActive !== false);
        if (activeVars.length > 0) {
          return activeVars.some((v) => Number(v.stock || 0) > 0);
        }
        return Number(p.stock || 0) > 0;
      })
      .slice(0, 2);
  }, [upsells, items]);

  const handleQuickAddUpsell = async (piece) => {
    const activeVars = (piece.variants || []).filter((v) => v.isActive !== false);
    const defaultVariant = activeVars.find((v) => Number(v.stock || 0) > 0);
    setAddingUpsellId(piece._id);
    try {
      await addToCart(piece, 1, defaultVariant?.sku, { openBag: false });
    } catch (err) {
      toast.error(err?.userMessage || err?.message || 'Could not add companion piece.');
    } finally {
      setAddingUpsellId('');
    }
  };

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            key="bag-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: ATELIER_EASE }}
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
            aria-label="Shopping bag"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b bag-drawer-head">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] grid place-items-center text-[var(--color-primary)]">
                  <ShoppingBag size={18} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-medium ink-muted">Shopping Bag</p>
                  <h2 className="font-display text-2xl leading-none mt-1">
                    Your selection ({cartCount})
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close bag"
                className="atelier-action-btn"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            {items.length > 0 && (
              <div className="px-6 py-3.5 text-xs border-b bag-drawer-head">
                <p className="mb-2 ink-soft flex items-center gap-2">
                  <Truck size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {remaining === 0
                      ? 'Complimentary insured Pakistan delivery unlocked.'
                      : `Add ${formatPrice(remaining)} more for free nationwide shipping.`}
                  </span>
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
                  <div className="w-12 h-12 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] grid place-items-center text-[var(--color-primary)] mb-4">
                    <ShoppingBag size={20} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <p className="font-display text-2xl mb-2">Your shopping bag is empty.</p>
                  <p className="text-sm mb-6 max-w-xs ink-muted">
                    Explore our hand-finished gold and pearl works to begin curating your box.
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
                <>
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
                          transition={{ duration: 0.22, ease: ATELIER_EASE }}
                          className="flex gap-4 py-4 bag-drawer-item"
                        >
                          <Link
                            to={`/product/${product.slug || ''}`}
                            onClick={closeDrawer}
                            className="w-20 aspect-[4/5] shrink-0 overflow-hidden bag-drawer-thumb"
                          >
                            <img
                              src={getProductImageSrc(product)}
                              alt={product.name || specimen.title}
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
                                {product.name || specimen.title}
                              </Link>
                              <button
                                type="button"
                                onClick={() => removeItem(item._id)}
                                aria-label={`Remove ${product.name || specimen.title}`}
                                className="text-xs font-medium ink-oxblood shrink-0 hover:underline"
                              >
                                Remove
                              </button>
                            </div>

                            {item.variantSku && (
                              <p className="text-xs mt-0.5 ink-muted">
                                Option: {item.variantSku}
                              </p>
                            )}

                            <p className="text-sm font-medium mt-1 text-[var(--color-primary)]">
                              {formatPrice(item.price)}
                            </p>

                            <div className="mt-auto pt-2 flex items-center justify-between">
                              <div className="qty-stepper">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                                  aria-label="Decrease quantity"
                                  className="w-8 h-8 grid place-items-center"
                                >
                                  <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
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
                                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                                </button>
                              </div>

                              <span className="text-xs font-semibold ink-soft">
                                {formatPrice(Number(item.price || 0) * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {/* Gift Wrapping & Handwritten Note */}
                  <div className="py-4 border-b hairline-rule">
                    <button
                      type="button"
                      onClick={() => setGiftPanelOpen((prev) => !prev)}
                      aria-expanded={giftPanelOpen}
                      className="w-full flex items-center justify-between text-left bg-transparent border-0 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold ink-soft inline-flex items-center gap-1.5">
                          <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
                          <span>Gift Wrapping &amp; Note</span>
                        </p>
                        <p className="text-xs ink-muted mt-0.5">
                          {giftOptions.packaging === 'cedar_box'
                            ? `Cedar Gift Box (+${formatPrice(cedarBoxFee)})`
                            : 'Unbleached Cotton Pouch · Complimentary'}
                          {giftOptions.note ? ' · Note enclosed' : ''}
                        </p>
                      </div>
                      <span className="text-xs ink-brass font-medium">
                        {giftPanelOpen ? 'Hide' : 'Edit'}
                      </span>
                    </button>

                    {giftPanelOpen && (
                      <div className="mt-3 pt-3 border-t hairline-rule space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            aria-selected={giftOptions.packaging === 'cotton_pouch'}
                            onClick={() => setGiftOptions({ packaging: 'cotton_pouch' })}
                            className="chip text-left px-3 py-2 flex-col items-start"
                          >
                            <span className="block text-xs font-medium">Cotton Pouch</span>
                            <span className="block text-[11px] opacity-80">Complimentary</span>
                          </button>
                          <button
                            type="button"
                            aria-selected={giftOptions.packaging === 'cedar_box'}
                            onClick={() => setGiftOptions({ packaging: 'cedar_box' })}
                            className="chip text-left px-3 py-2 flex-col items-start"
                          >
                            <span className="block text-xs font-medium">Cedar Gift Box</span>
                            <span className="block text-[11px] opacity-80">
                              +{formatPrice(cedarBoxFee)}
                            </span>
                          </button>
                        </div>

                        <div>
                          <label htmlFor="drawer-gift-note" className="block text-xs ink-soft mb-1">
                            Handwritten card message (optional)
                          </label>
                          <textarea
                            id="drawer-gift-note"
                            rows={2}
                            maxLength={280}
                            value={giftOptions.note}
                            onChange={(e) => setGiftOptions({ note: e.target.value })}
                            placeholder="Write a warm dedication for the parcel card..."
                            className="w-full px-3 py-2 text-xs"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs ink-soft cursor-pointer">
                          <input
                            type="checkbox"
                            checked={giftOptions.hidePrice}
                            onChange={(e) => setGiftOptions({ hidePrice: e.target.checked })}
                          />
                          <span>Hide prices on printed parcel slip</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Complete the Look Upsells */}
                  {companionPlates.length > 0 && (
                    <div className="py-4">
                      <p className="text-xs font-semibold ink-muted mb-2.5">Pair with your selection</p>
                      <div className="space-y-2.5">
                        {companionPlates.map((piece) => (
                          <div key={piece._id} className="paper-box p-2.5 flex items-center gap-3">
                            <img
                              src={getProductImageSrc(piece)}
                              alt={piece.name}
                              width="44"
                              height="52"
                              referrerPolicy="no-referrer"
                              className="w-11 h-14 object-cover shrink-0 bag-drawer-thumb"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/product/${piece.slug}`}
                                onClick={closeDrawer}
                                className="text-sm font-medium hover:underline truncate block"
                              >
                                {piece.name}
                              </Link>
                              <p className="text-xs ink-muted">{formatPrice(piece.price)}</p>
                            </div>
                            <button
                              type="button"
                              disabled={addingUpsellId === piece._id}
                              onClick={() => handleQuickAddUpsell(piece)}
                              className="plate-link-btn shrink-0"
                            >
                              {addingUpsellId === piece._id ? 'Adding...' : 'Add'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 space-y-3 border-t bag-drawer-foot">
                {packagingFee > 0 && (
                  <div className="flex items-baseline justify-between text-xs ink-soft">
                    <span>Cedar gift box</span>
                    <span>+{formatPrice(packagingFee)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium ink-soft">
                    Subtotal (PKR)
                  </span>
                  <span className="font-display text-2xl font-semibold text-[var(--color-primary)]">
                    {formatPrice(totalWithPackaging)}
                  </span>
                </div>
                <p className="text-xs ink-muted flex items-center gap-1.5">
                  <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>No login needed — COD &amp; Bank Transfer in PKR at checkout.</span>
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      navigate('/cart');
                    }}
                    className="btn-secondary w-full"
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
                    <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Checkout</span>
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