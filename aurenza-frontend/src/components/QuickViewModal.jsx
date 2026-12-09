import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import SizeGuideModal from './SizeGuideModal';
import { getPlateSpecimen } from '../utils/cataloguePlates';
import { getProductGalleryImages } from '../utils/productImages';
import { ATELIER_EASE, modalRevealTransition } from '../utils/motionPresets';

const QuickViewModal = ({ product, specimen: passedSpecimen, open, onClose }) => {
  const { addToCart } = useCart();
  const { isWished, toggleWishlist } = useAuth();
  const { formatPrice } = useCurrency();
  const [activePhoto, setActivePhoto] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedSku, setSelectedSku] = useState('');
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const activeVariants = (product?.variants || []).filter((v) => v.isActive !== false);

  useEffect(() => {
    if (!open || !product) return undefined;
    setActivePhoto(0);
    setQty(1);
    setAdded(false);
    const first = (product.variants || []).find((v) => v.isActive !== false && v.stock > 0);
    setSelectedSku(first?.sku || '');

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, product, onClose]);

  const isReady = Boolean(open && product);
  const specimen = passedSpecimen || (product ? getPlateSpecimen(product, 0) : null);
  const images = product ? getProductGalleryImages(product) : [];
  const selectedVariant = activeVariants.find((v) => v.sku === selectedSku);
  const price = Number(selectedVariant?.price ?? product?.price ?? 0);
  const compareAt = Number(product?.compareAtPrice || 0);
  const stock = selectedVariant
    ? selectedVariant.stock
    : activeVariants.length
    ? activeVariants.reduce((s, v) => s + Number(v.stock || 0), 0)
    : typeof product?.stock === 'number'
    ? product.stock
    : 12;
  const wished = product ? isWished(product._id) : false;

  const handleAdd = async () => {
    if (!product || busy || stock < 1) return;
    if (activeVariants.length > 0 && !selectedSku) {
      toast.error('Please choose a size or option first.');
      return;
    }
    setBusy(true);
    try {
      await addToCart(product, qty, selectedSku || undefined);
      setAdded(true);
      onClose();
    } catch (err) {
      toast.error(err?.userMessage || err?.message || 'Could not add this plate.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isReady && specimen && (
        <motion.div
          key="quickview-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: ATELIER_EASE }}
          className="catalogue-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Plate inspection: ${specimen.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="quickview-modal"
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={modalRevealTransition}
            className="catalogue-modal"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="catalogue-modal-close"
            >
              ✕ Close
            </button>

            <div className="catalogue-modal-media">
              <div className="catalogue-modal-frame">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={images[activePhoto] || images[0]}
                    src={images[activePhoto] || images[0]}
                    alt={specimen.title}
                    width="480"
                    height="600"
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0.35 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.35 }}
                    transition={{ duration: 0.22, ease: ATELIER_EASE }}
                    className="w-full h-full object-cover"
                  />
                </AnimatePresence>
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {images.map((src, i) => (
                    <button
                      type="button"
                      key={i}
                      onClick={() => setActivePhoto(i)}
                      aria-label={`View study ${i + 1}`}
                      className={`catalogue-modal-thumb ${i === activePhoto ? 'is-active' : ''}`}
                    >
                      <img src={src} alt="" width="56" height="64" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 md:p-8 md:pt-14 pt-12 flex flex-col overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b hairline-rule">
                <span className="specimen-stamp">💎 {specimen.categoryLabel}</span>
                <span className="text-xs ink-muted">
                  ⭐ {Number(product.rating || 4.9).toFixed(1)} · {stock > 0 ? `${stock} in studio` : 'Out of stock'}
                </span>
              </div>

              <h2 className="font-display text-3xl leading-tight mb-2">{product.name || specimen.title}</h2>

              <div className="flex items-baseline gap-3 mb-4">
                <span className="text-lg font-semibold text-[var(--emerald)]">{formatPrice(price)}</span>
                {compareAt > price && (
                  <span className="text-sm line-through ink-muted">
                    {formatPrice(compareAt)}
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed mb-4 ink-soft">
                {product.description}
              </p>

              <dl className="plate-specs plate-specs--ruled mb-4">
                <dt>Metal</dt>
                <dd>{specimen.metal}</dd>
                <dt>Weight</dt>
                <dd>{specimen.weight}</dd>
                <dt>Size</dt>
                <dd>{specimen.size}</dd>
              </dl>

              <div className="flex items-center justify-between gap-2 mb-5">
                <p className="font-hand text-lg ink-soft">
                  “{specimen.benchNote}”
                </p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="plate-link-btn shrink-0"
                >
                  📏 Size Guide
                </button>
              </div>

              {activeVariants.length > 0 && (
                <div className="mb-5">
                  <p className="text-xs uppercase tracking-[0.16em] mb-2 ink-muted">
                    Choose fit
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeVariants.map((v) => {
                      const selected = v.sku === selectedSku;
                      return (
                        <button
                          key={v.sku}
                          type="button"
                          disabled={v.stock < 1}
                          aria-selected={selected}
                          onClick={() => {
                            setSelectedSku(v.sku);
                            setQty(1);
                          }}
                          className="chip"
                        >
                          {v.name || v.sku}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-stretch gap-2.5 mt-auto pt-3">
                <div className="qty-stepper" role="group" aria-label="Quantity">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-10 h-11 grid place-items-center"
                  >
                    −
                  </button>
                  <span className="w-7 text-center text-sm font-medium">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(10, Math.max(1, stock), q + 1))}
                    aria-label="Increase quantity"
                    className="w-10 h-11 grid place-items-center"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busy || stock < 1}
                  onClick={handleAdd}
                  className="btn-primary flex-1"
                >
                  {added ? '✓ Added to Bag' : stock < 1 ? 'Out of stock' : '🛍️ Add to Bag'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product._id)}
                  aria-pressed={wished}
                  aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="btn-outline px-3.5"
                >
                  {wished ? '❤️ Saved' : '🤍 Save'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 mt-4 text-xs border-t hairline-rule">
                {product.tryOnType && product.tryOnType !== 'none' ? (
                  <Link
                    to={`/try-on?productId=${product._id}`}
                    onClick={onClose}
                    className="hover:underline ink-soft"
                  >
                    🪞 Portrait try-on →
                  </Link>
                ) : (
                  <span />
                )}
                <Link
                  to={`/product/${product.slug}`}
                  onClick={onClose}
                  className="catalogue-hero-link"
                >
                  <span>Full product page</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialCategory={specimen?.categoryLabel}
      />
    </AnimatePresence>
  );
};

export default QuickViewModal;
