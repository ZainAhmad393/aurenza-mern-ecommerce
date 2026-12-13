import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, Heart, ScanFace, ShoppingBag, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import QuickViewModal from './QuickViewModal';
import { BlurImage } from './ui/Primitives';
import { getPlateSpecimen } from '../utils/cataloguePlates';
import { getProductImageSrc, getSecondaryHoverImage } from '../utils/productImages';
import { ATELIER_EASE, VIEWPORT_ONCE, folioFadeUp, getStaggerDelay } from '../utils/motionPresets';

const optimizeImg = (url, width = 760) => {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('cloudinary.com') && url.includes('/upload/') && !url.includes('/f_auto')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  return url;
};

const ProductCard = ({ product, index = 0 }) => {
  const { addToCart } = useCart();
  const { isWished, toggleWishlist } = useAuth();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [hoverFailed, setHoverFailed] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const wished = isWished(product._id);
  const hasVariants = Boolean(product.variants?.some((v) => v.isActive));
  const totalVariantStock = hasVariants
    ? product.variants
        .filter((v) => v.isActive)
        .reduce((sum, v) => sum + Number(v.stock || 0), 0)
    : null;

  const stock = hasVariants
    ? totalVariantStock
    : typeof product.stock === 'number'
      ? product.stock
      : null;

  const soldOut = stock === 0;
  const specimen = getPlateSpecimen(product, index);

  const primaryImage = optimizeImg(getProductImageSrc(product));
  const secondaryRaw = getSecondaryHoverImage(product);
  const secondaryImage =
    secondaryRaw && secondaryRaw !== primaryImage ? optimizeImg(secondaryRaw) : '';
  const fallbackImage = getProductImageSrc({ ...product, images: [], image: '', imageUrl: '' });

  const isOnSale = Number(specimen.compareAtPrice) > Number(specimen.price);
  const badge = soldOut
    ? { text: 'Sold Out', sale: false }
    : isOnSale
      ? { text: 'SALE', sale: true }
      : null;

  const hasReviews = Number(product.numReviews) > 0 && Number(product.rating) > 0;
  const canTryOn = Boolean(product.tryOnType && product.tryOnType !== 'none');

  const handleAction = async () => {
    if (busy || soldOut) return;
    if (hasVariants) {
      navigate(`/product/${product.slug}`);
      return;
    }
    setBusy(true);
    try {
      await addToCart(product);
    } catch (err) {
      toast.error(err?.userMessage || err?.message || 'Could not add this piece.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <motion.article
        className="plate"
        variants={folioFadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={VIEWPORT_ONCE}
        custom={getStaggerDelay(index % 4, 0.045, 0.2)}
      >
        <div className="plate-frame">
          {badge && (
            <span className={`plate-badge ${badge.sale ? 'plate-badge--sale' : ''}`}>
              {badge.text}
            </span>
          )}

          <button
            type="button"
            onClick={() => toggleWishlist(product._id)}
            aria-pressed={wished}
            aria-label={
              wished
                ? `Remove ${product.name || specimen.title} from wishlist`
                : `Save ${product.name || specimen.title} to wishlist`
            }
            className="plate-wishlist-fab"
          >
            <motion.span
              key={String(wished)}
              initial={{ scale: 0.8 }}
              animate={{ scale: [0.8, 1.15, 1] }}
              transition={{ duration: 0.22, ease: ATELIER_EASE }}
              aria-hidden="true"
              className="inline-flex"
            >
              <Heart
                size={16}
                strokeWidth={1.5}
                fill={wished ? 'currentColor' : 'none'}
              />
            </motion.span>
          </button>

          <Link to={`/product/${product.slug}`} aria-label={`View ${product.name || specimen.title}`}>
            {primaryImage || fallbackImage ? (
              <>
                <BlurImage
                  src={imageFailed ? fallbackImage : primaryImage}
                  alt={product.name || specimen.title}
                  width="560"
                  height="700"
                  loading="lazy"
                  decoding="async"
                  onError={() => {
                    if (!imageFailed) setImageFailed(true);
                  }}
                  className={`plate-img-primary ${soldOut ? 'opacity-55' : ''}`}
                />
                {secondaryImage && !hoverFailed && (
                  <img
                    src={secondaryImage}
                    alt=""
                    aria-hidden="true"
                    width="560"
                    height="700"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setHoverFailed(true)}
                    className={`plate-img-hover ${soldOut ? 'opacity-55' : ''}`}
                  />
                )}
              </>
            ) : (
              <div className="w-full h-full grid place-items-center bg-[var(--color-surface-subtle)]">
                <span className="font-display text-xl tracking-[0.18em] text-[var(--color-ink-muted)]">
                  AURENZA
                </span>
              </div>
            )}
          </Link>

          <div className="plate-quickview-bar">
            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="plate-quickview-btn"
              aria-label={`Quick view ${product.name || specimen.title}`}
            >
              <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Quick view</span>
            </button>
          </div>
        </div>

        <div className="plate-label">
          <div className="flex items-start justify-between gap-2">
            <Link to={`/product/${product.slug}`} className="plate-title line-clamp-2 flex-1">
              {product.name || specimen.title}
            </Link>
            {canTryOn && (
              <Link
                to={`/try-on?productId=${product._id}`}
                aria-label={`Try on ${product.name || specimen.title}`}
                title="Try on"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-[var(--radius)] border border-[var(--color-border)] text-[var(--color-primary)] hover:bg-[var(--color-surface-subtle)] shrink-0"
              >
                <ScanFace size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Try on</span>
              </Link>
            )}
          </div>

          {hasReviews && (
            <div className="inline-flex items-center gap-1 text-xs ink-muted">
              <Star size={13} strokeWidth={1.5} fill="currentColor" className="text-[var(--color-accent-text)]" aria-hidden="true" />
              <span>
                {Number(product.rating).toFixed(1)} ({product.numReviews})
              </span>
            </div>
          )}

          <div className="plate-foot">
            <div className="flex flex-wrap items-baseline">
              <span className="plate-price">{formatPrice(specimen.price)}</span>
              {isOnSale && (
                <span className="plate-compare">{formatPrice(specimen.compareAtPrice)}</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleAction}
              disabled={busy || soldOut}
              className="plate-link-btn"
            >
              {!soldOut && !hasVariants && !busy && (
                <ShoppingBag size={14} strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>
                {soldOut ? 'Sold Out' : hasVariants ? 'Options' : busy ? 'Adding...' : 'Add'}
              </span>
            </button>
          </div>
        </div>
      </motion.article>

      <QuickViewModal
        product={product}
        specimen={specimen}
        open={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
};

export default ProductCard;