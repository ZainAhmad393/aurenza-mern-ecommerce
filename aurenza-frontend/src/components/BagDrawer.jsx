import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Lock, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { sanitizeProductDisplayName } from '../utils/cataloguePlates';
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

  const drawerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const lastFocusedRef = useRef(null);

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

  // Body scroll lock + focus trap when drawer is open
  useEffect(() => {
    if (!drawerOpen) return undefined;

    lastFocusedRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 40);

    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === 'function') {
        lastFocusedRef.current.focus();
      }
    };
  }, [drawerOpen, closeDrawer]);

  useEffect(() => {
    if (!drawerOpen || upsells.length > 0) return;
    cachedFetch('products:all', () => api.get('/products').then((res) => res.data))
      .then((data) => {
        const list = normalizeApiList(data);
        const featured = list.filter((p) => p?.isFeatured);
        setUpsells((featured.length ? featured : list).slice(0, 8));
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
      .slice(0, 4);
  }, [upsells, items]);

  const handleRemoveWithUndo = async (item) => {
    const snapshot = {
      product: item.product,
      quantity: item.quantity,
      variantSku: item.variantSku,
      name: sanitizeProductDisplayName(item.product?.name),
    };
    await removeItem(item._id);
    if (snapshot.product?._id) {
      toast(
        (t) => (
          <div className="flex items-center gap-3 text-sm">
            <span>Removed {snapshot.name}</span>
            <button
              type="button"
              onClick={async () => {
                toast.dismiss(t.id);
                await addToCart(snapshot.product, snapshot.quantity, snapshot.variantSku, {
                  openBag: true,
                  silent: true,
                });
              }}
              className="underline font-semibold text-[var(--color-accent-on-dark)] bg-transparent border-0 p-0 cursor-pointer"
            >
              Undo
            </button>
          </div>
        ),
        { duration: 4500 }
      );
    }
  };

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
            ref={drawerRef}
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
                <div className="w-10 h-10 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] grid place-items-center text-[var(--color-primary-text)]">
                  <ShoppingBag size={18} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium ink-muted">Shopping Bag</p>
                  <h2 className="font-display text-2xl leading-none mt-1">
                    Your bag ({cartCount})
                  </h2>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Close bag"
                className="atelier-icon-btn"
              >
                <X size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            {items.length > 0 && (
              <div className="px-6 py-3.5 text-sm border-b bag-drawer-head">
                <p className="mb-2 ink-soft flex items-center gap-2">
                  <Truck size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                  <span>
                    {remaining === 0
                      ? 'Free insured Pakistan delivery unlocked.'
                      : `Add ${formatPrice(remaining)} more for free nationwide delivery.`}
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
                  <div className="w-12 h-12 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] grid place-items-center text-[var(--color-primary-text)] mb-4">
                    <ShoppingBag size={20} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <p className="font-display text-2xl mb-2">Your shopping bag is empty.</p>
                  <p className="text-sm mb-6 max-w-xs ink-muted">
                    Explore our hand-finished gold and pearl works to begin curating your parcel.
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
                    {items.map((item) => {
                      const product = item.product || {};
                      const cleanName = sanitizeProductDisplayName(product.name);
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
                            className="w-[72px] h-[88px] shrink-0 overflow-hidden bag-drawer-thumb"
                          >
                            <img
                              src={getProductImageSrc(product)}
                              alt={cleanName}
                              width="72"
                              height="88"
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
                                {cleanName}
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleRemoveWithUndo(item)}
                                aria-label={`Remove ${cleanName}`}
                                title="Remove item"
                                className="w-9 h-9 rounded-full grid place-items-center text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-subtle)] shrink-0 cursor-pointer bg-transparent border-0"
                              >
                                <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            </div>

                            {item.variantSku && (
                              <p className="text-sm ink-muted">
                                Size: {item.variantSku}
                              </p>
                            )}

                            <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                              <div className="qty-stepper">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item._id, Math.max(1, item.quantity - 1))}
                                  aria-label="Decrease quantity"
                                  className="w-9 h-9 grid place-items-center"
                                >
                                  <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
                                </button>
                                <span className="w-7 text-center text-sm font-medium">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateItem(item._id, item.quantity + 1)}
                                  aria-label="Increase quantity"
                                  className="w-9 h-9 grid place-items-center"
                                >
                                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                                </button>
                              </div>

                              <span className="text-sm font-semibold text-[var(--color-primary-text)]">
                                {formatPrice(Number(item.price || 0) * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {/* Collapsed 1-line Gift Wrapping Row */}
                  <div className="py-4 border-b hairline-rule">
                    <button
                      type="button"
                      onClick={() => setGiftPanelOpen((prev) => !prev)}
                      aria-expanded={giftPanelOpen}
                      className="w-full flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-sm text-[var(--color-ink)] min-w-0 truncate">
                        <Gift size={16} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {giftOptions.packaging === 'cedar_box'
                            ? `Cedar Gift Box (+${formatPrice(cedarBoxFee)})`
                            : 'Cotton Pouch (Free)'}
                          {giftOptions.note ? ' · Card note added' : ''}
                        </span>
                      </span>
                      <span className="text-sm font-medium underline text-[var(--color-primary-text)] shrink-0">
                        {giftPanelOpen ? 'Done' : 'Edit'}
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
                            <span className="block text-sm font-medium">Cotton Pouch</span>
                            <span className="block text-xs opacity-80">Complimentary</span>
                          </button>
                          <button
                            type="button"
                            aria-selected={giftOptions.packaging === 'cedar_box'}
                            onClick={() => setGiftOptions({ packaging: 'cedar_box' })}
                            className="chip text-left px-3 py-2 flex-col items-start"
                          >
                            <span className="block text-sm font-medium">Cedar Box</span>
                            <span className="block text-xs opacity-80">+{formatPrice(cedarBoxFee)}</span>
                          </button>
                        </div>

                        <div>
                          <label htmlFor="drawer-gift-note" className="block text-sm ink-soft mb-1">
                            Handwritten card note (optional)
                          </label>
                          <textarea
                            id="drawer-gift-note"
                            rows={2}
                            maxLength={280}
                            value={giftOptions.note}
                            onChange={(e) => setGiftOptions({ note: e.target.value })}
                            placeholder="Write a personal note for the card..."
                            className="w-full px-3 py-2 text-sm"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-sm ink-soft cursor-pointer">
                          <input
                            type="checkbox"
                            checked={giftOptions.hidePrice}
                            onChange={(e) => setGiftOptions({ hidePrice: e.target.checked })}
                          />
                          <span>Hide prices on packing slip</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Horizontal scroll upsells */}
                  {companionPlates.length > 0 && (
                    <div className="py-4">
                      <p className="text-sm font-medium ink-muted mb-2.5">Pair with your selection</p>
                      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                        {companionPlates.map((piece) => {
                          const cleanPiece = sanitizeProductDisplayName(piece.name);
                          return (
                            <div
                              key={piece._id}
                              className="paper-box p-2.5 flex items-center gap-3 min-w-[240px] shrink-0"
                            >
                              <img
                                src={getProductImageSrc(piece)}
                                alt={cleanPiece}
                                width="48"
                                height="56"
                                referrerPolicy="no-referrer"
                                className="w-12 h-14 object-cover shrink-0 bag-drawer-thumb"
                              />
                              <div className="min-w-0 flex-1">
                                <Link
                                  to={`/product/${piece.slug}`}
                                  onClick={closeDrawer}
                                  className="text-sm font-medium hover:underline truncate block"
                                >
                                  {cleanPiece}
                                </Link>
                                <p className="text-sm ink-muted">{formatPrice(piece.price)}</p>
                              </div>
                              <button
                                type="button"
                                disabled={addingUpsellId === piece._id}
                                onClick={() => handleQuickAddUpsell(piece)}
                                className="plate-link-btn shrink-0"
                              >
                                {addingUpsellId === piece._id ? '...' : 'Add'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 space-y-3 border-t bag-drawer-foot">
                {packagingFee > 0 && (
                  <div className="flex items-baseline justify-between text-sm ink-soft">
                    <span>Cedar gift box</span>
                    <span>+{formatPrice(packagingFee)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium ink-soft">Subtotal</span>
                  <span className="font-display text-2xl font-semibold text-[var(--color-primary-text)]">
                    {formatPrice(totalWithPackaging)}
                  </span>
                </div>
                <p className="text-sm ink-muted flex items-center gap-1.5">
                  <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Guest checkout supported · PKR COD &amp; Bank Transfer</span>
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