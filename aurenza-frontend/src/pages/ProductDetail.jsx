import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import ProductCard from '../components/ProductCard';
import { Page, EASE } from '../components/ui/Primitives';
import LightStage from '../components/Lightstage';
import SizeGuideModal from '../components/SizeGuideModal';
import { getProductGalleryImages } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { ArrowRight, Check, Minus, Plus, Share2, Sparkles, Star } from 'lucide-react';
import { openAtelierAgent } from '../utils/agentEvents';

const RECENT_KEY = 'aurenza_recent_products';

const Accordion = ({ title, children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="detail-accordion-item">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center justify-between py-4 text-left bg-transparent border-0 cursor-pointer"
      >
        <span className="font-display text-xl">{title}</span>
        <span className="ink-brass" aria-hidden="true">
          {open ? <Minus size={14} strokeWidth={1.5} /> : <Plus size={14} strokeWidth={1.5} />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="pb-5 text-sm leading-relaxed ink-soft">
              {children}
            </div>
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
  const [reviews, setReviews] = useState({ items: [], average: 0, count: 0 });
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [relatedItems, setRelatedItems] = useState([]);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [restockChannel, setRestockChannel] = useState('email');
  const [restockContact, setRestockContact] = useState('');
  const [restockBusy, setRestockBusy] = useState(false);
  const [restockSaved, setRestockSaved] = useState(false);

  const { user, isWished, toggleWishlist } = useAuth();
  const { addToCart } = useCart();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    let active = true;
    const slugKey = `product:slug:${slug}`;
    const cachedProduct = getCachedSync(slugKey);
    if (cachedProduct) {
      setProduct(cachedProduct);
      const firstAvailable = cachedProduct.variants?.find((v) => v.isActive && v.stock > 0);
      setSelectedVariantSku(firstAvailable ? firstAvailable.sku : '');
    } else {
      setProduct(null);
      setSelectedVariantSku('');
    }
    setError(false);
    setActiveImg(0);
    setQty(1);
    setRestockSaved(false);
    setRestockContact('');

    cachedFetch(slugKey, () => api.get(`/products/slug/${slug}`).then((res) => res.data))
      .then((loaded) => {
        if (!active) return;
        setProduct(loaded);
        const firstAvailable = loaded.variants?.find((v) => v.isActive && v.stock > 0);
        if (firstAvailable) setSelectedVariantSku(firstAvailable.sku);

        try {
          const prev = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
          const filtered = prev.filter((item) => item._id !== loaded._id);
          setRecentItems(filtered.slice(0, 4));
          const compact = {
            _id: loaded._id,
            name: loaded.name,
            slug: loaded.slug,
            price: loaded.price,
            compareAtPrice: loaded.compareAtPrice,
            images: loaded.images,
            category: loaded.category,
            stock: loaded.stock,
            variants: loaded.variants,
          };
          localStorage.setItem(RECENT_KEY, JSON.stringify([compact, ...filtered].slice(0, 8)));
        } catch {
          setRecentItems([]);
        }
      })
      .catch(() => active && !cachedProduct && setError(true));

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!product?._id) return;
    api
      .get(`/reviews/product/${product._id}`)
      .then((r) => setReviews(r.data))
      .catch(() => setReviews({ items: [], average: 0, count: 0 }));

    const categoryId = product.category?._id || (typeof product.category === 'string' ? product.category : '');
    const req = categoryId ? `/products?category=${encodeURIComponent(categoryId)}` : '/products';
    const relKey = categoryId ? `products:cat:${categoryId}` : 'products:all';
    cachedFetch(relKey, () => api.get(req).then((res) => res.data))
      .then((data) => {
        const list = normalizeApiList(data).filter((item) => item._id !== product._id);
        setRelatedItems(list.slice(0, 4));
      })
      .catch(() => setRelatedItems([]));
  }, [product?._id, product?.category]);

  useEffect(() => {
    if (!product?.name) return undefined;
    document.title = `${product.name} — AURENZA`;

    const existing = document.getElementById('az-product-jsonld');
    if (existing) existing.remove();

    const gallery = getProductGalleryImages(product);
    const activeVars = product.variants?.filter((v) => v.isActive) || [];
    const availableCount = activeVars.length
      ? activeVars.reduce((sum, v) => sum + Number(v.stock || 0), 0)
      : Number(product.stock ?? 0);

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || 'Small-batch workshop jewellery by AURENZA.',
      sku: product.sku || product.slug || product._id,
      image: gallery,
      brand: {
        '@type': 'Brand',
        name: 'AURENZA',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'PKR',
        price: Number(product.price || 0),
        availability:
          availableCount > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        url: window.location.href,
      },
    };

    if (reviews?.count > 0 && reviews?.average > 0) {
      ld.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(reviews.average.toFixed(1)),
        reviewCount: reviews.count,
      };
    }

    const script = document.createElement('script');
    script.id = 'az-product-jsonld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify(ld);
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [product, reviews?.average, reviews?.count]);

  if (error) {
    return (
      <Page className="text-center">
        <h1 className="text-3xl mb-3">We couldn’t find that plate</h1>
        <Link to="/collections" className="btn-primary mt-4">
          Back to the catalogue
        </Link>
      </Page>
    );
  }

  if (!product) {
    return (
      <Page className="grid md:grid-cols-2 gap-12 animate-pulse" aria-busy="true">
        <div className="aspect-[4/5] skeleton-block" />
        <div className="space-y-4">
          <div className="h-5 w-2/5 skeleton-block" />
          <div className="h-5 w-3/4 skeleton-block" />
          <div className="h-5 w-1/3 skeleton-block" />
          <div className="h-5 w-full skeleton-block" />
          <div className="h-5 w-11/12 skeleton-block" />
        </div>
      </Page>
    );
  }

  const images = getProductGalleryImages(product);
  const activeVariants = product.variants?.filter((v) => v.isActive) || [];
  const hasActiveVariants = activeVariants.length > 0;
  const selectedVariant = activeVariants.find((v) => v.sku === selectedVariantSku);
  const displayPrice = Number(selectedVariant?.price ?? product.price ?? 0);
  const compareAt = Number(product.compareAtPrice || 0);
  const displayStock = selectedVariant
    ? selectedVariant.stock
    : hasActiveVariants
    ? 0
    : product.stock;
  const wished = isWished(product._id);

  const handleAdd = async () => {
    if (hasActiveVariants && !selectedVariantSku) {
      toast.error('Please choose an option first.');
      return;
    }
    try {
      await addToCart(product, qty, selectedVariantSku || undefined);
      setAdded(true);
      setTimeout(() => setAdded(false), 1800);
    } catch (e) {
      toast.error(e.userMessage || e.message || 'Could not add this item to your bag.');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Link copied to clipboard.');
      }
    } catch {
      // user cancelled share
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewForm.body.trim()) {
      toast.error('Please write a short review first.');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post('/reviews', {
        productId: product._id,
        rating: reviewForm.rating,
        title: reviewForm.title.trim(),
        body: reviewForm.body.trim(),
      });
      toast.success('Review submitted for approval.');
      setReviewForm({ rating: 5, title: '', body: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    const cleaned = restockContact.trim();
    if (!cleaned) {
      toast.error(
        restockChannel === 'email'
          ? 'Please enter your email address.'
          : 'Please enter your WhatsApp number.'
      );
      return;
    }
    setRestockBusy(true);
    try {
      const { data } = await api.post(`/products/${product._id}/restock-alert`, {
        contact: cleaned,
        channel: restockChannel,
        variantSku: selectedVariantSku || '',
      });
      setRestockSaved(true);
      toast.success(data.message || 'You are on the bench waitlist.');
    } catch (err) {
      toast.error(err.userMessage || err.response?.data?.message || 'Could not save waitlist request.');
    } finally {
      setRestockBusy(false);
    }
  };

  return (
    <Page className="pb-32 md:pb-24">
      <nav className="text-xs mb-8 ink-soft" aria-label="Breadcrumb">
        <Link to="/collections" className="hover:underline">Catalogue</Link>
        {product.category?.name && (
          <>
            {' / '}
            <Link to={`/collections?category=${product.category._id}`} className="hover:underline">
              {product.category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid md:grid-cols-2 gap-10 lg:gap-16">
        {/* Gallery */}
        <div className="detail-sticky-gallery">
          <LightStage src={images[activeImg]} alt={product.name} />
          {images.length > 1 && (
            <div className="flex gap-3 mt-3 overflow-x-auto no-scrollbar">
              {images.map((img, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setActiveImg(i)}
                  aria-label={`Show image ${i + 1}`}
                  className={`detail-thumb ${i === activeImg ? 'is-active' : ''}`}
                >
                  <img src={img} alt="" width="80" height="96" referrerPolicy="no-referrer" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <div className="flex items-center justify-between gap-4 mb-2">
            {product.category?.name && <p className="text-xs font-medium ink-muted">{product.category.name}</p>}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share product"
              className="inline-flex items-center gap-1.5 text-xs font-medium ink-soft hover:underline bg-transparent border-0 cursor-pointer"
            >
              <Share2 size={13} strokeWidth={1.5} />
              Share
            </button>
          </div>

          <h1 className="text-4xl md:text-5xl mb-3 leading-tight">{product.name}</h1>

          <div className="flex items-baseline gap-3 mb-6">
            <p className="text-2xl font-medium">{formatPrice(displayPrice)}</p>
            {compareAt > displayPrice && (
              <>
                <span className="text-base line-through ink-muted">
                  {formatPrice(compareAt)}
                </span>
                <span className="catalogue-badge-brass">
                  Save {Math.round(((compareAt - displayPrice) / compareAt) * 100)}%
                </span>
              </>
            )}
          </div>

          {hasActiveVariants && (
            <div className="mb-6">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-medium ink-soft">Select option</p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="plate-link-btn"
                >
                  Size &amp; fit guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeVariants.map((v) => {
                  const selected = v.sku === selectedVariantSku;
                  const oos = v.stock < 1;
                  return (
                    <button
                      type="button"
                      key={v.sku}
                      disabled={oos}
                      aria-selected={selected}
                      onClick={() => {
                        setSelectedVariantSku(v.sku);
                        setQty(1);
                      }}
                      className="chip"
                    >
                      {v.name || v.sku}
                    </button>
                  );
                })}
              </div>
              {selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= 5 && (
                <p className="text-xs mt-2 ink-oxblood">
                  Kiln batch scarcity · Only {selectedVariant.stock} remaining in this fit
                </p>
              )}
            </div>
          )}

          {!hasActiveVariants && (
            <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b hairline-rule">
              <span className="text-xs font-medium ink-muted">
                {displayStock > 0 && displayStock <= 5
                  ? `Limited batch — Only ${displayStock} left`
                  : displayStock > 5
                  ? 'Ready in Lahore workshop'
                  : 'Currently sold out'}
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="plate-link-btn"
              >
                Size &amp; fit guide
              </button>
            </div>
          )}

          {displayStock <= 0 && (
            <div className="mb-6 p-4 paper-box space-y-3">
              <p className="text-sm font-medium ink-oxblood">
                Currently out of stock on the bench
              </p>
              {restockSaved ? (
                <p className="text-xs ink-green">
                  Recorded. We will message you when the next batch is weighed and photographed.
                </p>
              ) : (
                <form onSubmit={handleRestockSubmit} className="space-y-2.5">
                  <p className="text-xs ink-soft">
                    Notify me when the next kiln batch opens:
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRestockChannel('email')}
                      className="chip"
                      aria-selected={restockChannel === 'email'}
                    >
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestockChannel('whatsapp')}
                      className="chip"
                      aria-selected={restockChannel === 'whatsapp'}
                    >
                      WhatsApp
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type={restockChannel === 'email' ? 'email' : 'tel'}
                      value={restockContact}
                      onChange={(e) => setRestockContact(e.target.value)}
                      placeholder={restockChannel === 'email' ? 'you@example.com' : '+92 300 1234567'}
                      className="flex-1 px-3 py-2 text-sm"
                      required
                    />
                    <button
                      type="submit"
                      disabled={restockBusy}
                      className="btn-primary px-4"
                    >
                      {restockBusy ? 'Saving…' : 'Notify me'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <p className="mb-8 leading-relaxed text-sm md:text-base ink-soft">
            {product.description}
          </p>

          <div className="flex items-stretch gap-3 mb-5">
            <div className="qty-stepper" role="group" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-11 flex items-center justify-center bg-transparent border-0 cursor-pointer"
              >
                <Minus size={14} strokeWidth={1.5} />
              </button>
              <span className="w-8 text-center text-sm font-medium" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(10, Math.max(1, displayStock), q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-11 flex items-center justify-center bg-transparent border-0 cursor-pointer"
              >
                <Plus size={14} strokeWidth={1.5} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={displayStock < 1}
              className="btn-primary flex-1"
            >
              {added ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} strokeWidth={1.5} /> Added to bag
                </span>
              ) : displayStock < 1 ? 'Sold out' : 'Add to bag'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product._id)}
              aria-pressed={wished}
              aria-label={wished ? 'Remove from saved pieces' : 'Save piece'}
              className={`btn-secondary px-4 ${wished ? 'ink-oxblood' : ''}`}
            >
              {wished ? 'Saved' : 'Save'}
            </button>
          </div>

          {product.tryOnType && product.tryOnType !== 'none' && (
            <Link
              to={`/try-on?productId=${product._id}`}
              className="group flex items-center justify-between p-4 mb-3 paper-box"
            >
              <span>
                <span className="block font-display text-xl">Try this piece virtually</span>
                <span className="text-xs ink-muted">
                  Preview on your own portrait before ordering
                </span>
              </span>
              <ArrowRight size={16} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1 ink-brass shrink-0" />
            </Link>
          )}

          <button
            type="button"
            onClick={() =>
              openAtelierAgent({
                prompt: `Tell me full details, sizing, styling suggestions, and care tips for "${product.name}".`,
                autoSend: true,
              })
            }
            className="w-full text-left group flex items-center justify-between p-4 mb-8 paper-box cursor-pointer"
          >
            <span>
              <span className="inline-flex items-center gap-1.5 font-display text-xl">
                <Sparkles size={16} strokeWidth={1.5} className="ink-brass" /> Ask Auri about this piece
              </span>
              <span className="block text-xs ink-muted">
                Materials, sizing, styling pairings, and delivery estimates
              </span>
            </span>
            <ArrowRight size={16} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1 ink-brass shrink-0" />
          </button>

          <div className="border-t hairline-rule">
            <Accordion title="Details & Craft" defaultOpen>
              <dl className="plate-specs">
                {product.material && (
                  <>
                    <dt>Material</dt>
                    <dd>{product.material}</dd>
                  </>
                )}
                {product.sku && (
                  <>
                    <dt>SKU</dt>
                    <dd>{product.sku}</dd>
                  </>
                )}
                {product.category?.name && (
                  <>
                    <dt>Category</dt>
                    <dd>{product.category.name}</dd>
                  </>
                )}
              </dl>
            </Accordion>

            <Accordion title="Care & Delivery">
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Dispatched in linen-wrapped workshop boxes within 24–48 hours.</li>
                <li>Cash on Delivery &amp; Bank Transfer available nationwide across Pakistan.</li>
                <li>Store away from perfume, water, and direct humidity to preserve the finish.</li>
              </ul>
            </Accordion>

            <Accordion title={`Customer Reviews (${reviews.count})`}>
              <p className="mb-4">
                {reviews.count
                  ? `${reviews.average.toFixed(1)} out of 5 · ${reviews.count} approved reviews`
                  : 'No approved reviews yet.'}
              </p>
              <div className="space-y-3 mb-6">
                {reviews.items.map((r) => (
                  <article key={r._id} className="pt-3 border-t hairline-rule">
                    <div className="flex items-center gap-2 font-medium">
                      <span className="inline-flex items-center gap-0.5 ink-brass" aria-label={`${r.rating} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={13}
                            strokeWidth={1.5}
                            fill={n <= r.rating ? 'currentColor' : 'none'}
                          />
                        ))}
                      </span>
                      {r.title && <span>{r.title}</span>}
                    </div>
                    <p className="mt-1">{r.body}</p>
                    <p className="mt-1 text-xs ink-muted">
                      {r.user?.name || 'Aurenza customer'} · {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </article>
                ))}
              </div>

              {user && (
                <form onSubmit={submitReview} className="pt-4 space-y-3 border-t hairline-rule">
                  <p className="text-xs font-medium ink-soft">Leave a review</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setReviewForm((f) => ({ ...f, rating: star }))}
                        className={`star-btn ${star <= reviewForm.rating ? 'is-active' : ''}`}
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          size={15}
                          strokeWidth={1.5}
                          fill={star <= reviewForm.rating ? 'currentColor' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    placeholder="Headline (optional)"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={3}
                    placeholder="Share how this piece feels and wears…"
                    value={reviewForm.body}
                    onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))}
                    className="w-full px-3 py-2 text-sm"
                  />
                  <button type="submit" disabled={submittingReview} className="btn-secondary">
                    {submittingReview ? 'Submitting…' : 'Submit review'}
                  </button>
                </form>
              )}
            </Accordion>
          </div>
        </motion.div>
      </div>

      {relatedItems.length > 0 && (
        <section className="mt-20 pt-12 border-t hairline-rule">
          <p className="text-xs font-medium ink-muted mb-1">Pair with</p>
          <h2 className="text-3xl mb-8">Related pieces</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedItems.map((item, idx) => (
              <ProductCard key={item._id} product={item} index={idx} uniform />
            ))}
          </div>
        </section>
      )}

      {recentItems.length > 0 && (
        <section className="mt-16 pt-12 border-t hairline-rule">
          <p className="text-xs font-medium ink-muted mb-1">Recently viewed</p>
          <h2 className="text-3xl mb-8">Pieces you explored</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentItems.map((item, idx) => (
              <ProductCard key={item._id} product={item} index={idx} uniform />
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky buy bar */}
      <div className="md:hidden detail-mobile-bar">
        <div>
          <p className="text-xs font-medium ink-soft">Total</p>
          <p className="text-base font-medium">{formatPrice(displayPrice * qty)}</p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={displayStock < 1}
          className="btn-primary flex-1"
        >
          {added ? (
            <span className="inline-flex items-center gap-1.5">
              <Check size={15} strokeWidth={1.5} /> Added
            </span>
          ) : displayStock < 1 ? 'Sold out' : 'Add to bag'}
        </button>
      </div>

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialCategory={product?.category?.name}
      />
    </Page>
  );
};

export default ProductDetail;