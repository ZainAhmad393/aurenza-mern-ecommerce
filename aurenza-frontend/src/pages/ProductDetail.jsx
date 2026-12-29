import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Banknote,
  Check,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ScanFace,
  Share2,
  Star,
  Truck,
} from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import ProductCard from '../components/ProductCard';
import { Page, EASE } from '../components/ui/Primitives';
import LightStage from '../components/Lightstage';
import SizeGuideModal from '../components/SizeGuideModal';
import { sanitizeProductDisplayName } from '../utils/cataloguePlates';
import { getProductGalleryImages } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { openAtelierAgent } from '../utils/agentEvents';

const Accordion = ({ id, title, open, onToggle, children }) => (
  <div id={id} className="detail-accordion-item scroll-mt-24">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full flex items-center justify-between py-4 text-left bg-transparent border-0 cursor-pointer"
    >
      <span className="font-display text-xl text-[var(--color-ink)]">{title}</span>
      <span className="text-[var(--color-primary-text)]" aria-hidden="true">
        {open ? <Minus size={16} strokeWidth={1.5} /> : <Plus size={16} strokeWidth={1.5} />}
      </span>
    </button>
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
          className="overflow-hidden"
        >
          <div className="pb-5 text-sm leading-relaxed ink-soft">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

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
  const [relatedItems, setRelatedItems] = useState([]);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState('details');
  const [showStickyBar, setShowStickyBar] = useState(false);

  const [restockChannel, setRestockChannel] = useState('email');
  const [restockContact, setRestockContact] = useState('');
  const [restockBusy, setRestockBusy] = useState(false);
  const [restockSaved, setRestockSaved] = useState(false);

  const mainAddRef = useRef(null);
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
    setOpenAccordion('details');
    setRestockSaved(false);
    setRestockContact('');

    cachedFetch(slugKey, () => api.get(`/products/slug/${slug}`).then((res) => res.data))
      .then((loaded) => {
        if (!active) return;
        setProduct(loaded);
        const firstAvailable = loaded.variants?.find((v) => v.isActive && v.stock > 0);
        if (firstAvailable) setSelectedVariantSku(firstAvailable.sku);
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
    const target = mainAddRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [product?._id]);

  useEffect(() => {
    if (!product?.name) return undefined;
    const cleanTitle = sanitizeProductDisplayName(product.name);
    document.title = `${cleanTitle} — AURENZA`;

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
      name: cleanTitle,
      description: product.description || 'Hand-finished brass and pearl jewellery by AURENZA.',
      sku: product.sku || product.slug || product._id,
      image: gallery,
      brand: { '@type': 'Brand', name: 'AURENZA' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'PKR',
        price: Number(product.price || 0),
        availability:
          availableCount > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: window.location.href,
      },
    };

    const countVal = Number(reviews?.count || product.numReviews || 0);
    const avgVal = Number(reviews?.count > 0 ? reviews.average : product.rating || 0);
    if (countVal > 0 && avgVal > 0) {
      ld.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(avgVal.toFixed(1)),
        reviewCount: countVal,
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
        <h1 className="text-3xl mb-3">We couldn’t find this piece</h1>
        <Link to="/collections" className="btn-primary mt-4">
          Back to collections
        </Link>
      </Page>
    );
  }

  if (!product) {
    return (
      <Page className="detail-layout animate-pulse" aria-busy="true">
        <div className="aspect-[4/5] skeleton-block" />
        <div className="space-y-4">
          <div className="h-5 w-2/5 skeleton-block" />
          <div className="h-8 w-3/4 skeleton-block" />
          <div className="h-5 w-1/3 skeleton-block" />
          <div className="h-24 w-full skeleton-block" />
        </div>
      </Page>
    );
  }

  const displayName = sanitizeProductDisplayName(product.name, product.category?.name);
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

  // Reconcile review stats so card rating and PDP never conflict
  const approvedCount = Number(reviews?.count || 0);
  const totalReviewCount = Math.max(approvedCount, Number(product.numReviews || 0));
  const displayRating =
    reviews?.items?.length > 0 && Number(reviews.average || 0) > 0
      ? Number(reviews.average)
      : Number(product.rating || reviews?.average || 0);
  const hasReviews = totalReviewCount > 0 && displayRating > 0;

  const handleAdd = async () => {
    if (hasActiveVariants && !selectedVariantSku) {
      toast.error('Please choose a size or option first.');
      return;
    }
    try {
      await addToCart(product, qty, selectedVariantSku || undefined);
      setAdded(true);
      setTimeout(() => setAdded(false), 1800);
    } catch (e) {
      toast.error(e.userMessage || e.message || 'Could not add this piece to your bag.');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: displayName, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Link copied to clipboard.');
      }
    } catch {
      // user cancelled
    }
  };

  const jumpToReviews = () => {
    setOpenAccordion('reviews');
    requestAnimationFrame(() => {
      document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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
      toast.success(data.message || 'You are on the restock list.');
    } catch (err) {
      toast.error(err.userMessage || err.response?.data?.message || 'Could not save waitlist request.');
    } finally {
      setRestockBusy(false);
    }
  };

  return (
    <Page className="pb-28 md:pb-24">
      <div className="detail-layout">
        {/* Left 55%: Vertical thumbs desktop + Lightstage + mobile thumbs */}
        <div className="flex flex-col md:flex-row gap-4 items-start">
          {images.length > 1 && (
            <div className="hidden md:flex flex-col gap-3 shrink-0">
              {images.map((img, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setActiveImg(i)}
                  aria-label={`Show image ${i + 1}`}
                  className={`detail-thumb ${i === activeImg ? 'is-active' : ''}`}
                >
                  <img
                    src={img}
                    alt=""
                    width="72"
                    height="88"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 w-full min-w-0">
            <LightStage
              src={images[activeImg]}
              alt={displayName}
              images={images}
              activeIndex={activeImg}
              onSelectIndex={setActiveImg}
            />

            {images.length > 1 && (
              <div className="flex md:hidden gap-3 mt-3 overflow-x-auto no-scrollbar pb-1">
                {images.map((img, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setActiveImg(i)}
                    aria-label={`Show image ${i + 1}`}
                    className={`detail-thumb ${i === activeImg ? 'is-active' : ''}`}
                  >
                    <img
                      src={img}
                      alt=""
                      width="72"
                      height="88"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 45%: Sticky Purchase Column */}
        <motion.div
          className="detail-sticky-info"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          {/* 1. Breadcrumb */}
          <nav className="text-sm mb-3 ink-muted" aria-label="Breadcrumb">
            <Link to="/collections" className="hover:underline">
              Collections
            </Link>
            {product.category?.name && (
              <>
                {' / '}
                <Link
                  to={`/collections?category=${product.category.slug || product.category._id}`}
                  className="hover:underline"
                >
                  {product.category.name}
                </Link>
              </>
            )}
          </nav>

          {/* 2. Category eyebrow + Share */}
          <div className="flex items-center justify-between gap-4 mb-2">
            <p className="az-eyebrow-dark">
              {product.category?.name || 'Lahore Studio'}
            </p>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share piece"
              className="inline-flex items-center gap-1.5 text-sm font-medium ink-soft hover:text-[var(--color-primary-text)] bg-transparent border-0 cursor-pointer min-h-[36px]"
            >
              <Share2 size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Share</span>
            </button>
          </div>

          {/* 3. Title */}
          <h1 className="detail-title mb-2">{displayName}</h1>

          {/* 4. Rating link to #reviews */}
          {hasReviews && (
            <button
              type="button"
              onClick={jumpToReviews}
              className="inline-flex items-center gap-1.5 mb-4 text-sm ink-soft hover:text-[var(--color-primary-text)] bg-transparent border-0 p-0 cursor-pointer"
            >
              <Star
                size={15}
                strokeWidth={1.5}
                fill="currentColor"
                className="text-[var(--color-accent-text)]"
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--color-ink)]">
                {displayRating.toFixed(1)}
              </span>
              <span className="underline">
                ({totalReviewCount} {totalReviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </button>
          )}

          {/* 5. Price + savings */}
          <div className="flex flex-wrap items-baseline gap-3 mb-4">
            <p className="font-display text-3xl font-medium text-[var(--color-primary-text)]">
              {formatPrice(displayPrice)}
            </p>
            {compareAt > displayPrice && (
              <>
                <span className="text-base line-through ink-muted">
                  {formatPrice(compareAt)}
                </span>
                <span className="az-badge az-badge--sale">
                  Save {Math.round(((compareAt - displayPrice) / compareAt) * 100)}%
                </span>
              </>
            )}
          </div>

          {/* 6. Short description */}
          <p className="mb-6 leading-relaxed text-base ink-soft">
            {product.description}
          </p>

          {/* 7. Size selector + size guide */}
          {hasActiveVariants ? (
            <div className="mb-6">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-sm font-medium ink-soft">Choose size</p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="btn-text text-sm"
                >
                  <Ruler size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Size &amp; fit guide</span>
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
                <p className="text-sm mt-2 ink-oxblood">
                  Only {selectedVariant.stock} remaining in this size
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b hairline-rule">
              <span className="text-sm font-medium ink-muted">
                {displayStock > 0 && displayStock <= 5
                  ? `Only ${displayStock} left in studio`
                  : displayStock > 5
                    ? 'In stock · Ready in Lahore'
                    : 'Currently sold out'}
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="btn-text text-sm"
              >
                <Ruler size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Size guide</span>
              </button>
            </div>
          )}

          {displayStock <= 0 && (
            <div className="mb-6 p-4 paper-box space-y-3">
              <p className="text-sm font-medium ink-oxblood">
                Currently out of stock
              </p>
              {restockSaved ? (
                <p className="text-sm ink-green">
                  Recorded. We will message you when the next batch is ready.
                </p>
              ) : (
                <form onSubmit={handleRestockSubmit} className="space-y-2.5">
                  <p className="text-sm ink-soft">Notify me when back in stock:</p>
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
                      placeholder={restockChannel === 'email' ? 'you@example.com' : '0300 1234567'}
                      className="flex-1 px-3 py-2 text-sm"
                      required
                    />
                    <button type="submit" disabled={restockBusy} className="btn-primary px-5">
                      {restockBusy ? 'Saving...' : 'Notify me'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 8. Qty stepper + Add to bag + Wishlist heart */}
          <div ref={mainAddRef} className="flex items-stretch gap-3 mb-5">
            <div className="qty-stepper" role="group" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-12 flex items-center justify-center bg-transparent border-0 cursor-pointer"
              >
                <Minus size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <span className="w-8 text-center text-sm font-medium" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(10, Math.max(1, displayStock), q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-12 flex items-center justify-center bg-transparent border-0 cursor-pointer"
              >
                <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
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
                  <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Added to bag</span>
                </span>
              ) : displayStock < 1 ? (
                'Sold out'
              ) : (
                'Add to bag'
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product._id)}
              aria-pressed={wished}
              aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`w-12 h-12 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                wished
                  ? 'border-[var(--color-danger)] text-[var(--color-danger)] bg-[var(--color-surface-subtle)]'
                  : 'border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-primary)]'
              }`}
            >
              <Heart size={18} strokeWidth={1.5} fill={wished ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>

          {/* 9. Mini trust row */}
          <div className="grid grid-cols-3 gap-2 py-3.5 px-3 mb-5 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] text-sm">
            <span className="flex items-center gap-2 ink-soft">
              <Truck size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">Insured courier</span>
            </span>
            <span className="flex items-center gap-2 ink-soft">
              <Banknote size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">COD &amp; Bank</span>
            </span>
            <span className="flex items-center gap-2 ink-soft">
              <RotateCcw size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
              <span className="truncate">7-day exchange</span>
            </span>
          </div>

          {/* 10. Side-by-side Try virtually + Chat with us */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7">
            {product.tryOnType && product.tryOnType !== 'none' && (
              <Link
                to={`/try-on?productId=${product._id}`}
                className="group flex items-center justify-between gap-3 p-4 paper-box hover:border-[var(--color-primary)] transition-colors"
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-2 font-display text-lg text-[var(--color-ink)]">
                    <ScanFace size={16} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                    <span>Try virtually</span>
                  </span>
                  <span className="block text-sm ink-muted truncate">Live camera preview</span>
                </div>
                <ArrowRight size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
              </Link>
            )}

            <button
              type="button"
              onClick={() =>
                openAtelierAgent({
                  prompt: `Tell me sizing, care tips, and pairing advice for "${displayName}".`,
                  autoSend: true,
                })
              }
              className="group flex items-center justify-between gap-3 p-4 paper-box text-left cursor-pointer hover:border-[var(--color-primary)] transition-colors"
            >
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 font-display text-lg text-[var(--color-ink)]">
                  <MessageCircle size={16} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                  <span>Chat with us</span>
                </span>
                <span className="block text-sm ink-muted truncate">Sizing &amp; styling help</span>
              </div>
              <ArrowRight size={15} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Single-open Accordions */}
          <div className="border-t hairline-rule">
            <Accordion
              id="details"
              title="Details & Craft"
              open={openAccordion === 'details'}
              onToggle={() => setOpenAccordion((prev) => (prev === 'details' ? '' : 'details'))}
            >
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

            <Accordion
              id="care"
              title="Care & Delivery"
              open={openAccordion === 'care'}
              onToggle={() => setOpenAccordion((prev) => (prev === 'care' ? '' : 'care'))}
            >
              <ul className="space-y-2 list-disc pl-4">
                <li>Dispatched in linen-lined studio boxes within 24–48 hours from Lahore.</li>
                <li>Cash on Delivery and Bank Transfer available nationwide across Pakistan.</li>
                <li>Store in the cotton pouch away from perfume, water, and direct humidity.</li>
              </ul>
            </Accordion>

            <Accordion
              id="reviews"
              title={`Reviews (${totalReviewCount})`}
              open={openAccordion === 'reviews'}
              onToggle={() => setOpenAccordion((prev) => (prev === 'reviews' ? '' : 'reviews'))}
            >
              <p className="mb-4">
                {hasReviews
                  ? `${displayRating.toFixed(1)} out of 5 · ${totalReviewCount} customer ${totalReviewCount === 1 ? 'review' : 'reviews'}`
                  : 'No written reviews yet.'}
              </p>

              {reviews.items.length > 0 && (
                <div className="space-y-4 mb-6">
                  {reviews.items.map((r) => (
                    <article key={r._id} className="pt-3 border-t hairline-rule">
                      <div className="flex items-center gap-2 font-medium">
                        <span
                          className="inline-flex items-center gap-0.5 text-[var(--color-accent-text)]"
                          aria-label={`${r.rating} out of 5 stars`}
                        >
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
                      <p className="mt-1 text-sm ink-muted">
                        {r.user?.name || 'AURENZA customer'} · {new Date(r.createdAt).toLocaleDateString()}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              {user && (
                <form onSubmit={submitReview} className="pt-4 space-y-3 border-t hairline-rule">
                  <p className="text-sm font-medium ink-soft">Write a review</p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setReviewForm((f) => ({ ...f, rating: star }))}
                        className={`star-btn ${star <= reviewForm.rating ? 'is-active' : ''}`}
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          size={16}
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
                    className="w-full px-3.5 py-2.5 text-sm"
                  />
                  <textarea
                    rows={3}
                    placeholder="Share how this piece feels and wears..."
                    value={reviewForm.body}
                    onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm"
                  />
                  <button type="submit" disabled={submittingReview} className="btn-secondary">
                    {submittingReview ? 'Submitting...' : 'Submit review'}
                  </button>
                </form>
              )}
            </Accordion>
          </div>
        </motion.div>
      </div>

      {/* Bottom Complete the look */}
      {relatedItems.length > 0 && (
        <section className="mt-20 pt-12 border-t hairline-rule" aria-labelledby="complete-look-heading">
          <div className="catalogue-section-head">
            <div>
              <p className="az-eyebrow-dark mb-1">Pair With</p>
              <h2 id="complete-look-heading">Complete the look</h2>
            </div>
            <Link to="/collections" className="catalogue-hero-link">
              <span>View all pieces</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
          <div className="az-mobile-scroll-row">
            {relatedItems.map((item, idx) => (
              <ProductCard key={item._id} product={item} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky buy bar (shown only once user scrolls past main Add button) */}
      <AnimatePresence>
        {showStickyBar && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.22, ease: EASE }}
            className="md:hidden detail-mobile-bar"
          >
            <div className="min-w-0">
              <p className="text-sm ink-muted truncate">{displayName}</p>
              <p className="text-base font-semibold text-[var(--color-primary-text)]">
                {formatPrice(displayPrice * qty)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={displayStock < 1}
              className="btn-primary flex-1"
            >
              {added ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Added</span>
                </span>
              ) : displayStock < 1 ? (
                'Sold out'
              ) : (
                'Add to bag'
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialCategory={product?.category?.name}
      />
    </Page>
  );
};

export default ProductDetail;