import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiHeart, FiShoppingBag } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { getProductImageSrc } from '../utils/productImages';

const NEW_FOR_DAYS = 30;
const isNew = (product) => product.createdAt && Date.now() - new Date(product.createdAt).getTime() < NEW_FOR_DAYS * 864e5;

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [wished, setWished] = useState(() => Boolean(user?.wishlistIds?.includes(String(product._id))));
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    if (user?.wishlistIds) {
      setWished(user.wishlistIds.includes(String(product._id)));
    }
  }, [user?.wishlistIds, product._id]);

  const stock = typeof product.stock === 'number' ? product.stock : null;
  const soldOut = stock === 0;
  const lowStock = stock !== null && stock > 0 && stock <= 3;
  const tag = soldOut ? 'Sold out' : lowStock ? `Only ${stock} left` : isNew(product) ? 'New arrival' : null;
  const categoryName = typeof product.category === 'object' ? product.category?.name : '';
  const image = getProductImageSrc(product);
  const fallbackImage = getProductImageSrc({ ...product, images: [], image: '', imageUrl: '' });

  const handleAdd = async () => {
    if (busy || soldOut) return;
    setBusy(true);
    try {
      await addToCart(product);
      toast.success('Added to your bag');
    } catch {
      toast.error('Could not add this piece. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const toggleWish = async () => {
    const next = !wished;
    setWished(next);
    try {
      const { data } = await api.post('/wishlist', { productId: product._id });
      if (user && data.productIds) {
        user.wishlistIds = data.productIds;
      }
      toast.success(next ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch {
      setWished(!next);
      toast.error('Please log in to save your wishlist');
    }
  };

  return (
    <motion.article className="az-product-card h-full" whileHover={{ y: -2 }} transition={{ duration: .2 }}>
      <div className="az-product-photo">
        <Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          {(image || fallbackImage) ? (
            <img
              src={imageFailed ? fallbackImage : image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={(event) => { if (!imageFailed && event.currentTarget.src !== new URL(fallbackImage, window.location.href).href) setImageFailed(true); }}
              className={soldOut ? 'opacity-60' : ''}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(145deg, var(--bg-secondary), var(--bg-tertiary))', color: 'var(--text-gold)' }}>
              <span className="font-display text-2xl tracking-[.18em]">A.</span>
            </div>
          )}
        </Link>
        {tag && <span className="az-product-tag">{tag}</span>}
        <button
          type="button"
          onClick={toggleWish}
          aria-pressed={wished}
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          className="az-product-wish"
        >
          <FiHeart size={16} fill={wished ? 'currentColor' : 'none'} color={wished ? 'var(--champagne-gold)' : 'currentColor'} strokeWidth={1.6} />
        </button>
      </div>
      <div className="az-product-info">
        {categoryName && <p className="az-product-category">{categoryName}</p>}
        <Link to={`/product/${product.slug}`} className="az-product-name">{product.name}</Link>
        <p className="az-product-price">Rs. {Number(product.price || 0).toLocaleString('en-PK')}</p>
        <button className="az-product-add" onClick={handleAdd} disabled={busy || soldOut}>
          <span className="inline-flex items-center justify-center gap-2"><FiShoppingBag size={13} />{soldOut ? 'Sold out' : busy ? 'Adding…' : 'Add to bag'}</span>
        </button>
      </div>
    </motion.article>
  );
};

export default ProductCard;
