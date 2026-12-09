import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import QuickViewModal from './QuickViewModal';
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

  let badge = null;
  if (soldOut) {
    badge = { text: 'Sold Out', sale: false };
  } else if (specimen.compareAtPrice > specimen.price) {
    badge = { text: '✨ Sale', sale: true };
  } else if (product.isFeatured) {
    badge = { text: '✨ Bestseller', sale: false };
  }

  const rating = Number(product.rating || 4.8).toFixed(1);
  const reviewCount = Number(product.numReviews || 12);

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
            aria-label={wished ? `Remove ${product.name || specimen.title} from wishlist` : `Save ${product.name || specimen.title} to wishlist`}
            className="plate-wishlist-fab"
          >
            <motion.span
              key={String(wished)}
              initial={{ scale: 0.72 }}
              animate={{ scale: [0.72, 1.22, 1] }}
              transition={{ duration: 0.28, ease: ATELIER_EASE }}
              aria-hidden="true"
            >
              {wished ? '❤️' : '🤍'}
            </motion.span>
          </button>

          <Link to={`/product/${product.slug}`} aria-label={`View ${product.name || specimen.title}`}>
            {primaryImage || fallbackImage ? (
              <>
                <img
                  src={imageFailed ? fallbackImage : primaryImage}
                  alt={product.name || specimen.title}
                  width="560"
                  height="700"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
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
              <div className="w-full h-full grid place-items-center bg-[var(--blush)]">
                <span className="font-display text-2xl tracking-[0.2em]">AURENZA</span>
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
              👁️ Quick View
            </button>
          </div>
        </div>

        <div className="plate-label">
          <div className="plate-label-top">
            <span className="specimen-stamp">{specimen.categoryLabel}</span>
            <span className="text-xs font-medium ink-muted">
              ⭐ {rating} ({reviewCount})
            </span>
          </div>

          <Link to={`/product/${product.slug}`} className="plate-title">
            {product.name || specimen.title}
          </Link>

          <p className="text-xs ink-muted line-clamp-1 mb-1">
            💎 {specimen.metal} · {specimen.weight}
          </p>

          <div className="plate-foot">
            <div className="flex flex-wrap items-baseline">
              <span className="plate-price">
                {formatPrice(specimen.price)}
              </span>
              {specimen.compareAtPrice > specimen.price && (
                <span className="plate-compare">
                  {formatPrice(specimen.compareAtPrice)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleAction}
              disabled={busy || soldOut}
              className="plate-link-btn"
            >
              {soldOut ? 'Sold Out' : hasVariants ? 'Options →' : busy ? 'Adding…' : '🛍️ Add'}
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