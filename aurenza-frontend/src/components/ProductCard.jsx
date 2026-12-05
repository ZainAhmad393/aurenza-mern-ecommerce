import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiHeart, FiShoppingBag, FiArrowRight } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getProductGalleryImages, getProductImageSrc } from '../utils/productImages';

const NEW_FOR_DAYS = 30;
const isNew = (product) =>
  product.createdAt &&
  Date.now() - new Date(product.createdAt).getTime() < NEW_FOR_DAYS * 864e5;

const optimizeImg = (url, width = 640) => {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('cloudinary.com') && url.includes('/upload/') && !url.includes('/f_auto')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  return url;
};

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const { isWished, toggleWishlist } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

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
  const lowStock = stock !== null && stock > 0 && stock <= 3;

  const price = Number(product.price || 0);
  const compareAt = Number(product.compareAtPrice || 0);
  const discountPct =
    compareAt > price && price > 0 ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

  const tag = soldOut
    ? 'Sold out'
    : lowStock
    ? `Only ${stock} left`
    : isNew(product)
    ? 'New arrival'
    : null;

  const categoryName = typeof product.category === 'object' ? product.category?.name : '';
  const gallery = getProductGalleryImages(product);
  const primaryImage = optimizeImg(getProductImageSrc(product));
  const secondaryImage = gallery.length > 1 ? optimizeImg(gallery[1]) : '';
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
    <motion.article
      className="az-product-card"
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
    >
      <div className="az-product-photo">
        <Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          {primaryImage || fallbackImage ? (
            <>
              <img
                src={imageFailed ? fallbackImage : primaryImage}
                alt={product.name}
                loading="lazy"
                decoding="async"
                onError={() => {
                  if (!imageFailed) setImageFailed(true);
                }}
                className={`az-img-primary ${soldOut ? 'opacity-55' : ''}`}
              />
              {secondaryImage && !imageFailed && (
                <img
                  src={secondaryImage}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className={`az-img-hover ${soldOut ? 'opacity-55' : ''}`}
                />
              )}
            </>
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                background: 'var(--bg-secondary)',
                color: 'var(--text-gold)',
              }}
            >
              <span className="font-display text-2xl tracking-[0.18em]">A.</span>
            </div>
          )}
        </Link>

        <div className="az-product-badges">
          {discountPct > 0 && !soldOut && (
            <span className="az-product-tag is-sale">−{discountPct}%</span>
          )}
          {tag && <span className="az-product-tag">{tag}</span>}
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product._id)}
          aria-pressed={wished}
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          className="az-product-wish"
        >
          <FiHeart
            size={15}
            fill={wished ? 'var(--champagne-gold)' : 'none'}
            color={wished ? 'var(--champagne-gold)' : 'currentColor'}
            strokeWidth={1.7}
          />
        </button>
      </div>

      <div className="az-product-info">
        {categoryName && <p className="az-product-category">{categoryName}</p>}
        <Link to={`/product/${product.slug}`} className="az-product-name line-clamp-1">
          {product.name}
        </Link>

        <div className="az-product-price-row">
          <p className="az-product-price">Rs. {price.toLocaleString('en-PK')}</p>
          {compareAt > price && (
            <span className="az-product-compare">Rs. {compareAt.toLocaleString('en-PK')}</span>
          )}
        </div>

        <button
          type="button"
          className="az-product-add"
          onClick={handleAction}
          disabled={busy || soldOut}
        >
          {soldOut ? (
            'Sold out'
          ) : hasVariants ? (
            <>
              <span>Select option</span>
              <FiArrowRight size={13} />
            </>
          ) : (
            <>
              <FiShoppingBag size={13} />
              <span>{busy ? 'Adding…' : 'Add to bag'}</span>
            </>
          )}
        </button>
      </div>
    </motion.article>
  );
};

export default ProductCard;