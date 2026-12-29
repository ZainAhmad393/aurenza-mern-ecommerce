import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Banknote,
  Check,
  Copy,
  Eye,
  Gem,
  Gift,
  RotateCcw,
  ScanFace,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import toast from 'react-hot-toast';

import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { BlurImage, ProductGridSkeleton } from '../components/ui/Primitives';

const QuickViewModal = lazy(() => import('../components/QuickViewModal'));
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { parseHeroTitleSegments } from '../utils/storeConfigHelpers';
import {
  INDEX_CATEGORIES,
  filterProductsByIndex,
  getProductCategoryKey,
  getPlateSpecimen,
  sanitizeProductDisplayName,
} from '../utils/cataloguePlates';
import {
  GIFT_BUDGETS,
  GIFT_OCCASIONS,
  findGiftMatches,
} from '../utils/giftFinder';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { VIEWPORT_ONCE, folioFadeUp, getStaggerDelay } from '../utils/motionPresets';

const HERO_PLATE_IMAGE = '/assets/aurenza-hero-necklace-pearls.webp';

const TRUST_ICONS = [Truck, Gem, RotateCcw, Banknote];

const DEFAULT_TRUST_ITEMS = [
  'Free insured delivery above Rs. 8,000',
  '18k & 22k gold-dipped brass',
  '7-day studio exchange',
  'Cash on Delivery & Bank Transfer',
];

const CATEGORY_TILES = [
  {
    key: 'necklaces',
    title: 'Necklaces & Haars',
    src: '/assets/category-necklaces-pendant.webp',
    to: '/collections?category=necklaces',
  },
  {
    key: 'earrings',
    title: 'Earrings & Jhumkas',
    src: '/assets/category-earrings-gold-pearl.webp',
    to: '/collections?category=earrings',
  },
  {
    key: 'rings',
    title: 'Solitaire Rings',
    src: '/assets/jewellery_emerald_ring_1796451480433.jpg',
    to: '/collections?category=rings',
  },
  {
    key: 'bracelets',
    title: 'Bangles & Cuffs',
    src: '/assets/category-bracelets-gold-bangles.webp',
    to: '/collections?category=bracelets',
  },
];

const CUSTOMER_REVIEWS = [
  {
    id: 'rev-1',
    author: 'Ayesha Malik',
    city: 'Lahore',
    rating: 5,
    productName: 'Solstice Medallion Pendant',
    productSlug: 'solstice-pendant-necklace',
    body: 'Wore the 18-inch Solstice chain straight through an outdoor Eid lunch and dinner. The brushed finish pairs naturally with real 22k bangles.',
  },
  {
    id: 'rev-2',
    author: 'Zoya Qureshi',
    city: 'Islamabad',
    rating: 5,
    productName: 'Nizam Kundan & Emerald Suite',
    productSlug: 'celebration-heritage-set',
    body: 'Most polki collars pull at the neckline after an hour. The silk-cord ties and hinged links stayed flat until midnight, and the cedar box arrived immaculate.',
  },
  {
    id: 'rev-3',
    author: 'Hira Siddiqui',
    city: 'Karachi',
    rating: 5,
    productName: 'Molten Baroque Pearl Drops',
    productSlug: 'pearl-drop-earrings',
    body: 'Ordered with Cash on Delivery in Karachi without creating an account—delivered in two days with matched freshwater pearls.',
  },
];

const RATING_BREAKDOWN = [
  { stars: 5, pct: 91 },
  { stars: 4, pct: 7 },
  { stars: 3, pct: 2 },
  { stars: 2, pct: 0 },
  { stars: 1, pct: 0 },
];

const GALLERY_SHOTS = [
  {
    id: 'gal-1',
    src: '/assets/aurenza-editorial-jewellery-styling.webp',
    caption: 'Silk & Pearl Study · Gulberg Bench',
    to: '/collections',
  },
  {
    id: 'gal-2',
    src: '/assets/category-jewellery-sets-celebration.webp',
    caption: 'Nizam Polki Kundan & Emerald',
    to: '/product/celebration-heritage-set',
  },
  {
    id: 'gal-3',
    src: '/assets/occasion-nikkah-jewellery.webp',
    caption: 'Nikkah Ivory Pearls',
    to: '/combos?event=nikkah',
  },
  {
    id: 'gal-4',
    src: '/assets/occasion-eid-jewellery.webp',
    caption: 'Eid Evening Reflections',
    to: '/combos?event=eid',
  },
  {
    id: 'gal-5',
    src: '/assets/occasion-mehndi-jewellery.webp',
    caption: 'Mehndi & Sangeet Domes',
    to: '/combos?event=mehndi',
  },
  {
    id: 'gal-6',
    src: '/assets/tryon-feature-banner.webp',
    caption: 'Virtual Try-On Studio',
    to: '/try-on',
  },
];

const orderFeaturedFirst = (list) => {
  const featured = [];
  const rest = [];
  list.forEach((p) => {
    if (p?.isFeatured) featured.push(p);
    else rest.push(p);
  });
  return [...featured, ...rest];
};

const Home = () => {
  const { formatPrice } = useCurrency();
  const { addToCart } = useCart();
  const { config } = useStoreConfig();
  const initialProducts = getCachedSync('products:all');

  const [products, setProducts] = useState(() =>
    initialProducts ? orderFeaturedFirst(normalizeApiList(initialProducts)) : []
  );
  const [status, setStatus] = useState(() => (initialProducts ? 'ready' : 'loading'));
  const [attempt, setAttempt] = useState(0);
  const [activeIndex, setActiveIndex] = useState('all');

  const [giftOccasion, setGiftOccasion] = useState('all');
  const [giftBudget, setGiftBudget] = useState('any');
  const [showGiftPreview, setShowGiftPreview] = useState(false);
  const [quickViewTarget, setQuickViewTarget] = useState(null);
  const [quickViewMounted, setQuickViewMounted] = useState(false);

  useEffect(() => {
    if (quickViewTarget) setQuickViewMounted(true);
  }, [quickViewTarget]);

  useEffect(() => {
    document.title = 'AURENZA — Modern Jewellery Atelier (PKR)';
  }, []);

  useEffect(() => {
    let active = true;
    const cached = getCachedSync('products:all');
    if (cached && attempt === 0) {
      setProducts(orderFeaturedFirst(normalizeApiList(cached)));
      setStatus('ready');
    } else {
      setStatus('loading');
    }

    const load = async () => {
      try {
        const data = await cachedFetch(
          'products:all',
          () => api.get('/products?limit=100').then((r) => r.data),
          { force: attempt > 0 }
        );
        if (!active) return;
        setProducts(orderFeaturedFirst(normalizeApiList(data)));
        setStatus('ready');
      } catch (err) {
        if (!active) return;
        console.error('Unable to load catalogue pieces:', err);
        if (!getCachedSync('products:all')) setStatus('error');
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((v) => v + 1), []);

  const countsByIndex = useMemo(() => {
    const counts = { all: products.length, rings: 0, necklaces: 0, earrings: 0, bracelets: 0, sets: 0 };
    products.forEach((p) => {
      const key = getProductCategoryKey(p);
      if (counts[key] !== undefined) counts[key] += 1;
    });
    return counts;
  }, [products]);

  const visiblePlates = useMemo(() => {
    const filtered = filterProductsByIndex(products, activeIndex);
    return filtered.slice(0, 8);
  }, [products, activeIndex]);

  const heroFeatured = useMemo(() => {
    if (!products.length) return null;
    return (
      products.find((p) => p.showInHero) ||
      products.find((p) => p.isFeatured) ||
      products[0]
    );
  }, [products]);

  const signaturePiece = useMemo(() => {
    if (!products.length) return null;
    return (
      products.find((p) => String(p.slug || '').includes('celebration') || String(p.slug || '').includes('kundan')) ||
      products.find((p) => getProductCategoryKey(p) === 'sets') ||
      products[1] ||
      products[0]
    );
  }, [products]);

  const signatureSpecimen = useMemo(
    () => (signaturePiece ? getPlateSpecimen(signaturePiece, 3) : null),
    [signaturePiece]
  );

  const giftMatches = useMemo(
    () =>
      findGiftMatches(products, {
        occasion: giftOccasion,
        budget: giftBudget,
        metal: 'any',
      }),
    [products, giftOccasion, giftBudget]
  );

  const giftCollectionsHref = useMemo(() => {
    const params = new URLSearchParams();
    if (giftOccasion !== 'all') params.set('occasion', giftOccasion);
    if (giftBudget !== 'any') params.set('budget', giftBudget);
    const qs = params.toString();
    return qs ? `/collections?${qs}` : '/collections';
  }, [giftOccasion, giftBudget]);

  const heroTitleSegments = useMemo(() => {
    const segs = parseHeroTitleSegments(config.heroTitle);
    let lastItalicIdx = -1;
    segs.forEach((s, i) => {
      if (s.italic) lastItalicIdx = i;
    });
    return segs.map((s, i) => ({
      ...s,
      italic: s.italic && i === lastItalicIdx,
    }));
  }, [config.heroTitle]);

  const trustHighlights = useMemo(
    () =>
      Array.isArray(config.marqueeItems) && config.marqueeItems.length > 0
        ? config.marqueeItems.slice(0, 4)
        : DEFAULT_TRUST_ITEMS,
    [config.marqueeItems]
  );

  const copyOfferCode = () => {
    if (!config.activeOfferCode) return;
    navigator.clipboard?.writeText(config.activeOfferCode).catch(() => {});
    toast.success(`Copied code ${config.activeOfferCode}`);
  };

  return (
    <main id="main" className="catalogue-main">
      {/* 1. HERO CAMPAIGN */}
      <section className="atelier-hero" aria-label="AURENZA Studio Campaign">
        <img
          src={HERO_PLATE_IMAGE}
          alt="Hand-knotted baroque pearl necklace and 18k medallion worn against silk"
          className="atelier-hero-bg"
          width="1000"
          height="765"
          loading="eager"
          fetchpriority="high"
          decoding="sync"
        />
        <div className="atelier-hero-overlay" aria-hidden="true" />

        <div className="atelier-hero-inner">
          <div>
            <motion.p
              className="atelier-hero-eyebrow"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.04}
            >
              {config.heroEyebrow || 'Lahore Studio · Hand-Finished Brass & Pearls'}
            </motion.p>

            <motion.h1
              className="atelier-hero-title"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.1}
            >
              {heroTitleSegments.map((seg, i) =>
                seg.italic ? <em key={i}>{seg.text}</em> : <span key={i}>{seg.text}</span>
              )}
            </motion.h1>

            <motion.p
              className="atelier-hero-lead"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.18}
            >
              {config.heroSubtitle ||
                'Architectural 18k and 22k gold-dipped jewellery crafted for modern Pakistani wardrobes and priced cleanly in PKR.'}
            </motion.p>

            <motion.div
              className="flex flex-wrap items-center gap-4"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.24}
            >
              <a href="#curated-collection" className="btn-gold">
                <span>{config.heroPrimaryCtaText || 'Shop Collection'}</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </a>
              <Link to="/try-on" className="btn-secondary btn-secondary-on-green">
                <ScanFace size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{config.heroSecondaryCtaText || 'Virtual Try-On'}</span>
              </Link>
            </motion.div>
          </div>

          <div className="atelier-hero-aside">
            {heroFeatured && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="atelier-hero-card"
              >
                <Link to={`/product/${heroFeatured.slug}`} className="atelier-hero-card-thumb">
                  <img
                    src={getProductImageSrc(heroFeatured)}
                    alt={sanitizeProductDisplayName(heroFeatured.name)}
                    width="96"
                    height="120"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[var(--color-accent-on-dark)]">
                    Featured piece
                  </p>
                  <Link
                    to={`/product/${heroFeatured.slug}`}
                    className="font-display text-xl text-[var(--color-on-primary)] hover:text-[var(--color-accent-on-dark)] transition-colors block truncate mt-0.5"
                  >
                    {sanitizeProductDisplayName(heroFeatured.name)}
                  </Link>
                  <p className="font-display text-lg font-medium text-[var(--color-accent-on-dark)] mt-1">
                    {formatPrice(heroFeatured.price)}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => setQuickViewTarget(heroFeatured)}
                      className="btn-secondary btn-secondary-on-green btn-compact"
                    >
                      <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Quick view</span>
                    </button>
                    {!(heroFeatured.variants || []).some((v) => v.isActive) && (
                      <button
                        type="button"
                        onClick={() => addToCart(heroFeatured)}
                        className="btn-gold btn-compact"
                      >
                        <ShoppingBag size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* 2. 4-ITEM TRUST ROW */}
      <div className="atelier-trust-bar" aria-label="Atelier service guarantees">
        <div className="atelier-trust-inner">
          {trustHighlights.map((item, idx) => {
            const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
            return (
              <span key={idx} className="inline-flex items-center gap-2.5 leading-snug [text-wrap:balance]">
                <Icon size={16} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Optional concise studio offer strip if configured */}
      {config.activeOfferBanner && (
        <div className="bg-[var(--color-surface)] border-b border-[var(--color-border)]">
          <div className="az-container py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium flex items-center gap-2 text-[var(--color-ink)]">
              <Gift size={16} strokeWidth={1.5} className="text-[var(--color-primary-text)] shrink-0" aria-hidden="true" />
              <span>{config.activeOfferBanner}</span>
            </p>
            <div className="flex items-center gap-3">
              {config.activeOfferCode && (
                <button
                  type="button"
                  onClick={copyOfferCode}
                  className="chip min-h-[40px] py-1.5 px-3.5 text-sm font-semibold"
                  title="Copy discount code"
                >
                  <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Code: {config.activeOfferCode}</span>
                </button>
              )}
              <Link to="/collections" className="catalogue-hero-link">
                <span>Shop offer</span>
                <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 3. SHOP BY CATEGORY (IVORY) */}
      <section className="az-section az-section--ivory" aria-labelledby="categories-heading">
        <div className="az-container">
          <div className="catalogue-section-head">
            <div>
              <h2 id="categories-heading">Shop by Category</h2>
              <p className="catalogue-section-note">
                Quiet everyday silhouettes and occasion pieces balanced for all-day wear.
              </p>
            </div>
            <Link to="/collections" className="catalogue-hero-link">
              <span>View all collections</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="az-category-grid">
            {CATEGORY_TILES.map((cat, idx) => (
              <motion.div
                key={cat.key}
                variants={folioFadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                custom={getStaggerDelay(idx, 0.05, 0.2)}
              >
                <Link to={cat.to} className="az-category-card group">
                  <div className="az-category-media">
                    <BlurImage
                      src={cat.src}
                      alt={cat.title}
                      width="560"
                      height="700"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2 bg-[var(--color-surface)]">
                    <div className="min-w-0">
                      <h3 className="font-display text-xl text-[var(--color-ink)] leading-snug truncate">
                        {cat.title}
                      </h3>
                      <p className="text-sm ink-muted mt-0.5">
                        {countsByIndex[cat.key] || 0}{' '}
                        {(countsByIndex[cat.key] || 0) === 1 ? 'piece' : 'pieces'}
                      </p>
                    </div>
                    <ArrowRight
                      size={16}
                      strokeWidth={1.5}
                      className="text-[var(--color-primary-text)] shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED COLLECTION — SINGLE PRODUCT GRID ON HOME (WARM BLUSH) */}
      <section
        id="curated-collection"
        className="az-section az-section--blush scroll-mt-20"
        aria-labelledby="featured-heading"
      >
        <div className="az-container">
          <div className="catalogue-section-head">
            <div>
              <p className="az-eyebrow-dark mb-2">Lahore Studio Batch</p>
              <h2 id="featured-heading">Featured Collection</h2>
              <p className="catalogue-section-note">
                Ready for dispatch across Pakistan with Cash on Delivery and Bank Transfer.
              </p>
            </div>
            <Link to="/collections" className="catalogue-hero-link">
              <span>View all</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div
            className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap mb-8 pb-1"
            role="group"
            aria-label="Filter featured collection by category"
          >
            {INDEX_CATEGORIES.map((item) => {
              const isActive = activeIndex === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`chip ${isActive ? 'is-selected' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setActiveIndex(item.key)}
                >
                  <span>{item.label}</span>
                  <span className="opacity-75">({countsByIndex[item.key] ?? 0})</span>
                </button>
              );
            })}
          </div>

          {status === 'loading' && (
            <ProductGridSkeleton count={4} cols="az-product-grid" />
          )}

          {status === 'error' && (
            <div className="py-12 px-6 paper-box text-center" role="alert">
              <p className="mb-4 ink-soft">
                The catalogue is taking a moment to respond.
              </p>
              <button type="button" className="btn-secondary" onClick={retry}>
                <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Reload collection</span>
              </button>
            </div>
          )}

          {status === 'ready' && visiblePlates.length > 0 && (
            <div className="az-mobile-scroll-row">
              {visiblePlates.map((product, index) => (
                <ProductCard
                  key={product?._id || product?.id || `piece-${index}`}
                  product={product}
                  index={index}
                />
              ))}
            </div>
          )}

          {status === 'ready' && visiblePlates.length === 0 && (
            <div className="py-12 px-6 paper-box text-center">
              <p className="font-display text-2xl mb-2">No pieces in this category right now.</p>
              <p className="text-sm mb-5 ink-soft">
                Return to all pieces or explore our full atelier catalogue.
              </p>
              <button type="button" className="btn-primary" onClick={() => setActiveIndex('all')}>
                Show all pieces
              </button>
            </div>
          )}

          {status === 'ready' && products.length > 8 && (
            <div className="mt-10 text-center">
              <Link to="/collections" className="btn-secondary">
                <span>Browse all {products.length} pieces</span>
                <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 5. SIGNATURE SPOTLIGHT (DEEP EMERALD, ASYMMETRIC 2-COL, IMAGE FIRST ON MOBILE) */}
      <section
        id="signature-spotlight"
        className="az-section az-section--emerald relative"
        aria-labelledby="spotlight-heading"
      >
        <div className="az-spotlight-inner">
          <div className="az-spotlight-media">
            <motion.img
              variants={folioFadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT_ONCE}
              src={
                signaturePiece
                  ? getProductImageSrc(signaturePiece)
                  : '/assets/category-jewellery-sets-celebration.webp'
              }
              alt={
                signaturePiece
                  ? sanitizeProductDisplayName(signaturePiece.name)
                  : 'Nizam Kundan & Emerald Suite'
              }
              width="680"
              height="850"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div>
            <p className="az-eyebrow mb-3">
              {config.spotlightEyebrow || 'Signature Study'}
            </p>

            <h2 id="spotlight-heading" className="text-[var(--color-on-primary)]">
              {signaturePiece
                ? sanitizeProductDisplayName(signaturePiece.name)
                : 'Nizam Kundan & Emerald Suite'}
            </h2>

            <p className="mt-4 text-[rgba(251,248,243,0.9)] leading-relaxed max-w-xl">
              {signaturePiece?.description ||
                'Hand-set uncut polki kundan stones nested in 24k foil bezels with emerald drops and a pivoting collar engineered to sit flat.'}
            </p>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-8 py-5 border-y hairline-rule-light">
              <div>
                <dt className="text-sm text-[var(--color-accent-on-dark)]">Material</dt>
                <dd className="text-sm mt-1 text-[var(--color-on-primary)]">
                  {signatureSpecimen?.metal || '22k antique polish & polki'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-[var(--color-accent-on-dark)]">Weight</dt>
                <dd className="text-sm mt-1 text-[var(--color-on-primary)]">
                  {signatureSpecimen?.weight || '64.0 g'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-[var(--color-accent-on-dark)]">Price</dt>
                <dd className="font-display text-xl font-medium text-[var(--color-accent-on-dark)] mt-0.5">
                  {formatPrice(signaturePiece?.price || 22500)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-4">
              {signaturePiece ? (
                <Link to={`/product/${signaturePiece.slug}`} className="btn-gold">
                  <span>View piece</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              ) : (
                <Link to="/collections" className="btn-gold">
                  <span>View piece</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              )}
              <Link
                to={signaturePiece ? `/try-on?productId=${signaturePiece._id}` : '/try-on'}
                className="btn-secondary btn-secondary-on-green"
              >
                <ScanFace size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Try virtually</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. COMPACT GIFT & OCCASION FINDER BAR (IVORY) */}
      <section
        id="gift-finder"
        className="az-section az-section--ivory scroll-mt-20"
        aria-labelledby="gift-finder-heading"
      >
        <div className="az-container">
          <div className="catalogue-section-head">
            <div>
              <h2 id="gift-finder-heading">Gift &amp; Occasion Finder</h2>
              <p className="catalogue-section-note">
                Select an occasion and PKR budget to open tailored pieces in Collections.
              </p>
            </div>
            <Link to="/build-your-bundle" className="catalogue-hero-link">
              <Gift size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Build a gift box</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="paper-box p-6 md:p-8 space-y-6">
            <div>
              <p className="text-sm font-medium ink-muted mb-3">Occasion</p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-1" role="group" aria-label="Gift occasion">
                {GIFT_OCCASIONS.map((occ) => (
                  <button
                    key={occ.id}
                    type="button"
                    aria-pressed={giftOccasion === occ.id}
                    className={`chip ${giftOccasion === occ.id ? 'is-selected' : ''}`}
                    onClick={() => {
                      setGiftOccasion(occ.id);
                      setShowGiftPreview(true);
                    }}
                  >
                    {occ.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t hairline-rule flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium ink-muted mb-3">Budget (PKR)</p>
                <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-1" role="group" aria-label="Gift budget">
                  {GIFT_BUDGETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={giftBudget === b.id}
                      className={`chip ${giftBudget === b.id ? 'is-selected' : ''}`}
                      onClick={() => {
                        setGiftBudget(b.id);
                        setShowGiftPreview(true);
                      }}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link to={giftCollectionsHref} className="btn-primary">
                  <span>View matching pieces</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowGiftPreview((prev) => !prev)}
                  className="btn-secondary"
                >
                  {showGiftPreview ? 'Hide preview' : 'Preview here'}
                </button>
              </div>
            </div>

            {showGiftPreview && giftMatches.items.length > 0 && (
              <div className="pt-6 border-t hairline-rule space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm ink-soft" aria-live="polite">
                    {giftMatches.isFallback
                      ? `Showing ${giftMatches.items.length} closest studio picks`
                      : `${giftMatches.exactCount} matching ${giftMatches.exactCount === 1 ? 'piece' : 'pieces'} in PKR`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftOccasion('all');
                      setGiftBudget('any');
                      setShowGiftPreview(false);
                    }}
                    className="btn-text text-sm"
                  >
                    Reset selection
                  </button>
                </div>

                <div className="az-mobile-scroll-row">
                  {giftMatches.items.slice(0, 4).map((product, index) => (
                    <ProductCard
                      key={product._id || `gift-${index}`}
                      product={product}
                      index={index}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7. CUSTOMER REVIEWS (WARM BLUSH) */}
      <section className="az-section az-section--blush az-defer-paint" aria-labelledby="reviews-heading">
        <div className="az-container">
          <div className="catalogue-section-head">
            <div>
              <h2 id="reviews-heading">
                Loved across Lahore, Karachi &amp; Islamabad
              </h2>
            </div>
            <Link to="/collections" className="catalogue-hero-link">
              <span>Shop verified favourites</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid lg:grid-cols-[0.85fr_2.15fr] gap-6 items-start">
            <div className="paper-box p-6 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-5xl text-[var(--color-primary-text)]">4.9</span>
                <div>
                  <div className="flex items-center gap-0.5 text-[var(--color-accent-text)]" aria-label="4.9 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={15} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                    ))}
                  </div>
                  <p className="text-sm ink-muted mt-1">184 verified studio orders</p>
                </div>
              </div>
              <div className="space-y-2.5 pt-3 border-t hairline-rule">
                {RATING_BREAKDOWN.map((row) => (
                  <div key={row.stars} className="flex items-center gap-3 text-sm">
                    <span className="w-9 ink-muted inline-flex items-center gap-1">
                      {row.stars}
                      <Star size={12} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[var(--color-surface-subtle)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--color-primary)]"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right ink-muted">{row.pct}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="az-reviews-track no-scrollbar">
              {CUSTOMER_REVIEWS.map((rev) => (
                <motion.article
                  key={rev.id}
                  variants={folioFadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={VIEWPORT_ONCE}
                  className="az-review-card flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-0.5 text-[var(--color-accent-text)]" aria-label={`${rev.rating} out of 5 stars`}>
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} size={14} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                        ))}
                      </div>
                      <span className="az-badge az-badge--primary text-xs py-0.5 px-2.5">
                        <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    </div>
                    <p className="text-sm ink-soft leading-relaxed">“{rev.body}”</p>
                  </div>

                  <div className="mt-5 pt-4 border-t hairline-rule flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-semibold text-[var(--color-ink)]">{rev.author}</p>
                      <p className="ink-muted">{rev.city}</p>
                    </div>
                    <Link
                      to={`/product/${rev.productSlug}`}
                      className="underline text-[var(--color-primary-text)] hover:text-[var(--color-accent-text)] text-right truncate max-w-[160px]"
                    >
                      {rev.productName}
                    </Link>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. LOOKBOOK (IVORY, 3 COLS DESKTOP / 2 COLS MOBILE) */}
      <section className="az-section az-section--ivory az-defer-paint" aria-labelledby="gallery-heading">
        <div className="az-container">
          <div className="catalogue-section-head">
            <div>
              <h2 id="gallery-heading">Lookbook</h2>
              <p className="catalogue-section-note">
                Worn portraits from our Gulberg studio and seasonal wedding commissions.
              </p>
            </div>
            <Link to="/lookbook" className="catalogue-hero-link">
              <span>Explore full lookbook</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="az-lookbook-grid">
            {GALLERY_SHOTS.map((shot, idx) => (
              <motion.div
                key={shot.id}
                variants={folioFadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={VIEWPORT_ONCE}
                custom={getStaggerDelay(idx, 0.04, 0.2)}
              >
                <Link to={shot.to} className="az-gallery-tile group">
                  <BlurImage
                    src={shot.src}
                    alt={shot.caption}
                    width="420"
                    height="525"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="az-gallery-caption">
                    <span>{shot.caption}</span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {quickViewMounted && (
        <Suspense fallback={null}>
          <QuickViewModal
            product={quickViewTarget}
            specimen={quickViewTarget ? getPlateSpecimen(quickViewTarget, 0) : null}
            open={Boolean(quickViewTarget)}
            onClose={() => setQuickViewTarget(null)}
          />
        </Suspense>
      )}
    </main>
  );
};

export default Home;