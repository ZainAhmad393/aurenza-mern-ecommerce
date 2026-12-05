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
import { ATELIER_EASE, VIEWPORT_ONCE, getStaggerDelay } from '../utils/motionPresets';

const optimizeImg = (url, width = 760) => {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('cloudinary.com') && url.includes('/upload/') && !url.includes('/f_auto')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  return url;
};

const ProductCard = ({ product, index = 0, uniform = false }) => {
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
        className={`plate ${uniform ? 'plate-uniform' : specimen.slotClass}`}
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT_ONCE}
        transition={{
          duration: 0.54,
          delay: getStaggerDelay(index % 4, 0.06, 0.24),
          ease: ATELIER_EASE,
        }}
      >
        <div className="plate-frame">
          <Link to={`/product/${product.slug}`} aria-label={`View ${specimen.title}`}>
            {primaryImage || fallbackImage ? (
              <>
                <img
                  src={imageFailed ? fallbackImage : primaryImage}
                  alt={specimen.title}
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
              <div className="plate-placeholder">
                <span className="font-display text-2xl tracking-[0.2em]">AURENZA</span>
              </div>
            )}
          </Link>
        </div>

        <div className="plate-label">
          <div className="plate-label-top">
            <span className="specimen-stamp">{specimen.plateNo}</span>
            <span className={`text-[11px] uppercase tracking-[0.16em] ${soldOut ? 'ink-oxblood' : stock !== null && stock <= 4 ? 'ink-brass' : 'ink-muted'}`}>
              {soldOut
                ? 'Out of stock'
                : stock !== null && stock <= 4
                ? `Only ${stock} left`
                : specimen.categoryLabel}
            </span>
          </div>

          <Link to={`/product/${product.slug}`} className="plate-title">
            {specimen.title}
          </Link>

          <dl className="plate-specs">
            <dt>Metal</dt>
            <dd>{specimen.metal}</dd>
            <dt>Weight</dt>
            <dd>{specimen.weight}</dd>
            <dt>Size</dt>
            <dd>{specimen.size}</dd>
          </dl>

          <div className="plate-foot">
            <div>
              <span className="plate-price">
                {formatPrice(specimen.price)}
              </span>
              {specimen.compareAtPrice > specimen.price && (
                <span className="plate-compare">
                  {formatPrice(specimen.compareAtPrice)}
                </span>
              )}
            </div>

            <div className="plate-actions">
              <button
                type="button"
                onClick={() => setQuickViewOpen(true)}
                className="plate-link-btn"
                aria-label={`Inspect ${specimen.title}`}
              >
                Inspect
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product._id)}
                aria-pressed={wished}
                aria-label={wished ? `Remove ${specimen.humanName} from saved` : `Save ${specimen.humanName}`}
                className={`plate-link-btn ${wished ? 'plate-link-btn--saved' : ''}`}
              >
                {wished ? 'Saved' : 'Save'}
              </button>

              <button
                type="button"
                onClick={handleAction}
                disabled={busy || soldOut}
                className="plate-link-btn"
              >
                {soldOut ? 'Sold' : hasVariants ? 'Options' : busy ? 'Adding…' : 'Add to bag'}
              </button>
            </div>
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