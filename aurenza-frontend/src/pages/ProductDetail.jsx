import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiShoppingBag, FiHeart, FiCheck, FiMinus, FiPlus, FiChevronDown } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Page, EASE } from '../components/ui/Primitives';
import LightStage from '../components/Lightstage';
import { getProductGalleryImages } from '../utils/productImages';

const Accordion = ({ title, children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center justify-between py-4 text-left">
        <span className="font-display text-lg">{title}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3 }}><FiChevronDown /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
            <div className="pb-5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ProductDetail = () => {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedVariantSku, setSelectedVariantSku] = useState('');
  const [added, setAdded] = useState(false);
  const { user } = useAuth();
  const [wished, setWished] = useState(false);
  const [reviews, setReviews] = useState({items:[],average:0,count:0});
  const { addToCart } = useCart();

  useEffect(() => {
    setProduct(null); setError(false); setActiveImg(0); setQty(1); setSelectedVariantSku('');
    api.get(`/products/slug/${slug}`).then((res) => setProduct(res.data)).catch(() => setError(true));
  }, [slug]);

  useEffect(() => {
    if (user?.wishlistIds && product?._id) {
      setWished(user.wishlistIds.includes(String(product._id)));
    }
  }, [user?.wishlistIds, product?._id]);

  useEffect(() => { if(product?._id) api.get(`/reviews/product/${product._id}`).then(r=>setReviews(r.data)).catch(()=>setReviews({items:[],average:0,count:0})); }, [product?._id]);

  const handleAdd = async () => {
    if (!product) return;
    if(hasActiveVariants&&!selectedVariantSku){toast.error('Please choose a variant first.');return;}
    try { await addToCart(product, qty, selectedVariantSku || undefined); } catch (e) { toast.error(e.userMessage || e.message || 'Could not add this item to your bag.'); return; }
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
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
      toast.error('Please log in to use your wishlist');
    }
  };

  if (error) return (
    <Page className="text-center">
      <h1 className="text-3xl mb-3">We couldn’t find that piece</h1>
      <Link to="/collections" className="btn-primary inline-block mt-4">Back to the collection</Link>
    </Page>
  );

  if (!product) return (
    <Page className="grid md:grid-cols-2 gap-12 animate-pulse" aria-busy="true">
      <div className="aspect-square rounded-2xl" style={{ background: 'var(--bg-tertiary)' }} />
      <div className="space-y-4">
        {[40, 70, 30, 100, 90].map((w, i) => <div key={i} className="h-5 rounded" style={{ width: `${w}%`, background: 'var(--bg-tertiary)' }} />)}
      </div>
    </Page>
  );

  const images = getProductGalleryImages(product);
  const selectedVariant = product.variants?.find(v => v.sku === selectedVariantSku && v.isActive);
  const displayPrice = selectedVariant?.price ?? product.price;
  const hasActiveVariants = product.variants?.some(v=>v.isActive);
  const displayStock = selectedVariant ? selectedVariant.stock : hasActiveVariants ? 0 : product.stock;

  return (
    <Page className="pb-32 md:pb-24">
      <nav className="text-sm mb-8" style={{ color: 'var(--text-muted)' }} aria-label="Breadcrumb">
        <Link to="/collections" className="hover:underline">Collection</Link>
        {product.category?.name && <> / <Link to={`/collections?category=${product.category._id}`} className="hover:underline">{product.category.name}</Link></>}
      </nav>

      <div className="grid md:grid-cols-2 gap-12 lg:gap-20">
        {/* Gallery */}
        <div className="md:sticky md:top-28 self-start">
          <LightStage src={images[activeImg]} alt={product.name} />
          {images.length > 1 && (
            <div className="flex gap-3">
              {images.map((img, i) => (
                <button key={i} onClick={() => setActiveImg(i)} aria-label={`Show image ${i + 1}`} className="relative w-20 h-20 rounded-xl overflow-hidden opacity-70 hover:opacity-100 transition-opacity" style={{ opacity: i === activeImg ? 1 : undefined }}>
                  <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
                  {i === activeImg && <motion.span layoutId="thumb-ring" className="absolute inset-0 rounded-xl" style={{ border: '2px solid var(--champagne-gold)' }} />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, ease: EASE }}>
          {product.category?.name && <p className="label-caps mb-3">{product.category.name}</p>}
          <h1 className="text-4xl md:text-5xl mb-4 leading-tight">{product.name}</h1>
          <p className="text-3xl mb-6" style={{ color: 'var(--text-gold)' }}>Rs. {Number(displayPrice || 0).toLocaleString('en-PK')}</p>
          {product.variants?.some(v=>v.isActive) && <label className="mb-5 block text-sm">Choose variant<select className="mt-2 w-full rounded-lg border p-3" value={selectedVariantSku} onChange={e=>{setSelectedVariantSku(e.target.value);setQty(1)}}><option value="">Choose a variant</option>{product.variants.filter(v=>v.isActive).map(v=><option key={v.sku} value={v.sku} disabled={v.stock<1}>{v.name||v.sku}{v.stock<1?' — out of stock':` — ${v.stock} available`}{v.price!==undefined?` · Rs. ${Number(v.price).toLocaleString('en-PK')}`:''}</option>)}</select></label>}
          {displayStock<=0 && <p className="mb-3 text-sm text-red-700">Currently out of stock</p>}
          <p className="mb-8 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{product.description}</p>

          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center rounded-full" style={{ border: '1px solid var(--border-subtle)' }} role="group" aria-label="Quantity">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="w-11 h-11 flex items-center justify-center"><FiMinus /></button>
              <span className="w-8 text-center tabular-nums" aria-live="polite">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(10, displayStock, q + 1))} aria-label="Increase quantity" className="w-11 h-11 flex items-center justify-center"><FiPlus /></button>
            </div>

            <motion.button whileTap={{ scale: 0.97 }} onClick={handleAdd} disabled={displayStock<1} className="btn-primary flex-1 flex items-center justify-center gap-2 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={added ? 'ok' : 'add'} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: 0.2 }} className="flex items-center gap-2">
                  {added ? <><FiCheck /> Added to bag</> : <><FiShoppingBag /> Add to bag</>}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <motion.button whileTap={{ scale: 0.85 }} onClick={toggleWish} aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'} className="btn-outline px-5">
              <motion.span animate={wished ? { scale: [1, 1.4, 1] } : {}} transition={{ duration: 0.4 }} className="block" style={{ color: wished ? 'var(--champagne-gold)' : undefined }}>
                <FiHeart fill={wished ? 'currentColor' : 'none'} />
              </motion.span>
            </motion.button>
          </div>

          {product.tryOnType && product.tryOnType !== 'none' && (
            <Link to={`/try-on?productId=${product._id}`} className="group flex items-center justify-between rounded-xl p-4 mb-8 card-surface">
              <span>
                <span className="block font-display text-lg">Try this on virtually</span>
                <span className="text-sm" style={{ color: 'var(--text-muted)' }}>See it on your photo before you buy</span>
              </span>
              <span className="transition-transform group-hover:translate-x-1" style={{ color: 'var(--text-gold)' }}>→</span>
            </Link>
          )}

          <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <Accordion title="Details" defaultOpen>
              <dl className="grid grid-cols-[110px_1fr] gap-y-2">
                {product.material && <><dt style={{ color: 'var(--text-muted)' }}>Material</dt><dd>{product.material}</dd></>}
                {product.sku && <><dt style={{ color: 'var(--text-muted)' }}>SKU</dt><dd>{product.sku}</dd></>}
                {product.category?.name && <><dt style={{ color: 'var(--text-muted)' }}>Category</dt><dd>{product.category.name}</dd></>}
              </dl>
            </Accordion>
          </div>
          <div className="mt-5" style={{ borderTop: '1px solid var(--border-subtle)' }}><Accordion title={`Customer reviews (${reviews.count})`}><p className="mb-3">{reviews.count ? `${reviews.average.toFixed(1)} out of 5 · ${reviews.count} approved reviews` : 'No approved reviews yet.'}</p>{reviews.items.map(r=><article key={r._id} className="border-t py-3"><p className="font-medium">{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)} {r.title}</p><p className="mt-1">{r.body}</p><p className="mt-1 text-xs" style={{color:'var(--text-muted)'}}>{r.user?.name||'Aurenza customer'} · {new Date(r.createdAt).toLocaleDateString()}</p></article>)}</Accordion></div>
        </motion.div>
      </div>

      {/* Mobile sticky buy bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 p-4 flex items-center gap-4 backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--card-bg) 92%, transparent)', borderTop: '1px solid var(--border-gold)' }}>
        <p className="text-lg" style={{ color: 'var(--text-gold)' }}>Rs. {(displayPrice * qty).toLocaleString()}</p>
        <button onClick={handleAdd} disabled={displayStock<1} className="btn-primary flex-1">{added ? 'Added ✓' : 'Add to bag'}</button>
      </div>
    </Page>
  );
};

export default ProductDetail;