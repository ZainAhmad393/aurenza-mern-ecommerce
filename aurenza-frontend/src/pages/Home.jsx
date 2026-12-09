import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import toast from 'react-hot-toast';

import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import QuickViewModal from '../components/QuickViewModal';
import { ProductGridSkeleton } from '../components/ui/Primitives';
import { useCart } from '../context/CartContext';
import { useCurrency } from '../context/CurrencyContext';
import { useStoreConfig } from '../context/StoreConfigContext';
import { parseHeroTitleSegments } from '../utils/storeConfigHelpers';
import {
  INDEX_CATEGORIES,
  filterProductsByIndex,
  getProductCategoryKey,
  getPlateSpecimen,
} from '../utils/cataloguePlates';
import {
  GIFT_BUDGETS,
  GIFT_METALS,
  GIFT_OCCASIONS,
  findGiftMatches,
} from '../utils/giftFinder';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { VIEWPORT_ONCE, folioFadeUp, getStaggerDelay } from '../utils/motionPresets';

const HERO_PLATE_IMAGE = '/assets/aurenza-hero-necklace-pearls.webp';

const CATEGORY_TILES = [
  {
    key: 'necklaces',
    emoji: '📿',
    title: 'Necklaces & Haars',
    note: '18k medallions & hand-knotted pearl drops',
    src: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    to: '/collections?category=necklaces',
    slot: 'az-uneven-tile--tall',
  },
  {
    key: 'earrings',
    emoji: '💎',
    title: 'Earrings & Jhumkas',
    note: 'Freshwater baroque pearls & filigree domes',
    src: '/assets/jewellery_pearl_earrings_1796451479609.jpg',
    to: '/collections?category=earrings',
    slot: '',
  },
  {
    key: 'rings',
    emoji: '💍',
    title: 'Solitaire Rings',
    note: 'Emerald-cut solitaires & stackable bands',
    src: '/assets/jewellery_emerald_ring_1796451480433.jpg',
    to: '/collections?category=rings',
    slot: '',
  },
  {
    key: 'bracelets',
    emoji: '✨',
    title: 'Bangles & Cuffs',
    note: 'Fluted 22k brushed cuffs in 2.4 & 2.6',
    src: '/assets/jewellery_golden_bangles_1796451478836.jpg',
    to: '/collections?category=bracelets',
    slot: 'az-uneven-tile--wide',
  },
];

const CATEGORY_EMOJI = {
  all: '✨',
  rings: '💍',
  necklaces: '📿',
  earrings: '💎',
  bracelets: '✨',
  sets: '👑',
};

const CUSTOMER_REVIEWS = [
  {
    id: 'rev-1',
    author: 'Ayesha Malik',
    city: 'Lahore',
    rating: 5,
    productName: 'Solstice Medallion Pendant',
    productSlug: 'solstice-pendant-necklace',
    body: 'Wore the 18-inch Solstice chain straight through an outdoor Eid lunch and dinner. The brushed finish matches real 22k bangles effortlessly.',
  },
  {
    id: 'rev-2',
    author: 'Zoya Qureshi',
    city: 'Islamabad',
    rating: 5,
    productName: 'Nizam Kundan & Emerald Suite',
    productSlug: 'celebration-heritage-set',
    body: 'Usually polki sets dig into the collarbone after an hour. The silk-cord ties and hinged links stayed flat until midnight, and the cedar box arrived immaculate.',
  },
  {
    id: 'rev-3',
    author: 'Hira Siddiqui',
    city: 'Karachi',
    rating: 5,
    productName: 'Molten Baroque Pearl Drops',
    productSlug: 'pearl-drop-earrings',
    body: 'Ordered via Cash on Delivery in Karachi without needing to register an account—received in two days with matched baroque pearls.',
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
    src: '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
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
    src: '/assets/tryon_editorial_portrait_1796451479392.jpg',
    caption: 'Try On Your Silhouette',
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
  const initialContent = getCachedSync('content:public');

  const [products, setProducts] = useState(() =>
    initialProducts ? orderFeaturedFirst(normalizeApiList(initialProducts)) : []
  );
  const [status, setStatus] = useState(() => (initialProducts ? 'ready' : 'loading'));
  const [attempt, setAttempt] = useState(0);
  const [activeIndex, setActiveIndex] = useState('all');
  const [storeContent, setStoreContent] = useState(() =>
    initialContent ? normalizeApiList(initialContent) : []
  );

  const [giftOccasion, setGiftOccasion] = useState('all');
  const [giftBudget, setGiftBudget] = useState('any');
  const [giftMetal, setGiftMetal] = useState('any');
  const [quickViewTarget, setQuickViewTarget] = useState(null);

  const spotlightRef = useRef(null);
  const { scrollYProgress: spotlightProgress } = useScroll({
    target: spotlightRef,
    offset: ['start end', 'end start'],
  });
  const spotlightImageY = useTransform(spotlightProgress, [0, 1], [-22, 22]);

  useEffect(() => {
    document.title = 'AURENZA — Modern Jewellery Atelier (PKR)';
  }, []);

  useEffect(() => {
    let active = true;
    cachedFetch('content:public', () => api.get('/content').then((r) => r.data))
      .then((data) => {
        if (active) setStoreContent(normalizeApiList(data));
      })
      .catch(() => {
        if (active) setStoreContent([]);
      });
    return () => {
      active = false;
    };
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
          () => api.get('/products').then((r) => r.data),
          { force: attempt > 0 }
        );
        if (!active) return;
        setProducts(orderFeaturedFirst(normalizeApiList(data)));
        setStatus('ready');
      } catch (err) {
        if (!active) return;
        console.error('Unable to load catalogue plates:', err);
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

  const visiblePlates = useMemo(
    () => filterProductsByIndex(products, activeIndex).slice(0, 8),
    [products, activeIndex]
  );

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
        metal: giftMetal,
      }),
    [products, giftOccasion, giftBudget, giftMetal]
  );

  const heroTitleSegments = useMemo(
    () => parseHeroTitleSegments(config.heroTitle),
    [config.heroTitle]
  );

  const marqueeList = useMemo(
    () => (Array.isArray(config.marqueeItems) && config.marqueeItems.length > 0 ? config.marqueeItems : []),
    [config.marqueeItems]
  );

  const legacyAnnouncement = useMemo(
    () => storeContent.find((c) => c.key === 'homepage-announcement' && c.isPublished && c.body),
    [storeContent]
  );

  const activeAnnouncement = useMemo(() => {
    if (config.announcementActive && config.announcementText) {
      return { title: config.announcementTitle, body: config.announcementText };
    }
    if (legacyAnnouncement) {
      return { title: legacyAnnouncement.title, body: legacyAnnouncement.body };
    }
    return null;
  }, [config.announcementActive, config.announcementTitle, config.announcementText, legacyAnnouncement]);

  const copyOfferCode = () => {
    if (!config.activeOfferCode) return;
    navigator.clipboard?.writeText(config.activeOfferCode).catch(() => {});
    toast.success(`Copied code ${config.activeOfferCode}`);
  };

  return (
    <main id="main" className="catalogue-main">
      {activeAnnouncement && (
        <div className="catalogue-announcement">
          {activeAnnouncement.title && (
            <strong className="mr-2 text-[var(--ivory)]">
              ✨ {activeAnnouncement.title} ·
            </strong>
          )}
          <span>{activeAnnouncement.body}</span>
        </div>
      )}

      {/* 1. CINEMATIC HERO + FLOATING FEATURED PIECE + ROTATING SEAL */}
      <section className="atelier-hero" aria-label="AURENZA Studio Campaign">
        <img
          src={HERO_PLATE_IMAGE}
          alt="Hand-knotted baroque pearl necklace and 18k medallion worn against silk"
          className="atelier-hero-bg"
          fetchpriority="high"
          decoding="async"
        />
        <div className="atelier-hero-overlay" aria-hidden="true" />

        <div className="atelier-hero-inner">
          <div>
            <motion.div
              className="atelier-hero-eyebrow"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.04}
            >
              <span>{config.heroEyebrow}</span>
            </motion.div>

            <motion.h1
              className="atelier-hero-title"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.12}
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
              custom={0.2}
            >
              {config.heroSubtitle}
            </motion.p>

            <motion.div
              className="flex flex-wrap items-center gap-5"
              variants={folioFadeUp}
              initial="hidden"
              animate="visible"
              custom={0.28}
            >
              <a href="#curated-collection" className="btn-rosegold btn-shimmer">
                <span>{config.heroPrimaryCtaText}</span>
              </a>
              <Link to="/try-on" className="atelier-hero-link">
                <span>{config.heroSecondaryCtaText}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </motion.div>
          </div>

          <div className="atelier-hero-aside">
            <div className="atelier-seal" aria-hidden="true">
              <span className="px-2">{config.heroSealText}</span>
            </div>

            {heroFeatured && (
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.25 }}
                className="atelier-hero-card"
              >
                <Link to={`/product/${heroFeatured.slug}`} className="atelier-hero-card-thumb">
                  <img
                    src={getProductImageSrc(heroFeatured)}
                    alt={heroFeatured.name}
                    width="96"
                    height="120"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="text-[10.5px] uppercase tracking-[0.18em] text-[var(--champagne)]">
                    ✨ Featured Plate
                  </p>
                  <Link
                    to={`/product/${heroFeatured.slug}`}
                    className="font-display text-xl text-[var(--ivory)] hover:text-[var(--champagne)] transition-colors block truncate mt-0.5"
                  >
                    {heroFeatured.name}
                  </Link>
                  <p className="text-sm font-semibold text-[var(--champagne)] mt-1">
                    {formatPrice(heroFeatured.price)}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => setQuickViewTarget(heroFeatured)}
                      className="btn-outline btn-outline-on-green btn-compact"
                    >
                      👁️ Quick View
                    </button>
                    {!(heroFeatured.variants || []).some((v) => v.isActive) && (
                      <button
                        type="button"
                        onClick={() => addToCart(heroFeatured)}
                        className="btn-rosegold btn-compact"
                      >
                        🛍️ Add
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* MARQUEE TRUST STRIP */}
      {marqueeList.length > 0 && (
        <div className="atelier-marquee" aria-label="Atelier benefits">
          <div className="atelier-marquee-track">
            {[...marqueeList, ...marqueeList].map((item, idx) => (
              <span key={idx} className="atelier-marquee-item">
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ADMIN-CONTROLLED ACTIVE PROMO OFFER STRIP */}
      {config.activeOfferBanner && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          aria-label="Active atelier offer"
          className="atelier-offer-strip"
        >
          <div className="max-w-[1380px] mx-auto px-4 md:px-9 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium flex items-center gap-2">
              <span aria-hidden="true">🎁</span>
              <span>{config.activeOfferBanner}</span>
            </p>
            <div className="flex items-center gap-3">
              {config.activeOfferCode && (
                <button
                  type="button"
                  onClick={copyOfferCode}
                  className="chip py-1.5 px-3.5 min-h-[34px] text-xs font-semibold"
                  title="Copy discount code"
                >
                  🏷️ Code: {config.activeOfferCode} · Copy
                </button>
              )}
              <Link to="/collections" className="catalogue-hero-link text-xs">
                Shop Offer →
              </Link>
            </div>
          </div>
        </motion.section>
      )}

      {/* 2. UNEVEN EDITORIAL CATEGORY GRID */}
      <section className="catalogue-wrap" aria-labelledby="categories-heading">
        <div className="catalogue-section-head">
          <div>
            <p className="specimen-stamp">💍 Curated Departments</p>
            <h2 id="categories-heading">
              Explore by <em>silhouette</em> &amp; metal.
            </h2>
            <p className="catalogue-section-note">
              Everyday gold medallions, weight-balanced jhumkas, and ceremonial polki suites priced in PKR.
            </p>
          </div>
          <Link to="/combos" className="catalogue-hero-link">
            <span>👑 Bridal &amp; Ceremony Suites</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="az-uneven-grid">
          {CATEGORY_TILES.map((cat, idx) => (
            <motion.div
              key={cat.key}
              variants={folioFadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT_ONCE}
              custom={getStaggerDelay(idx, 0.06, 0.24)}
              className={cat.slot}
            >
              <Link to={cat.to} className="az-uneven-tile group h-full w-full">
                <img
                  src={cat.src}
                  alt={cat.title}
                  width="560"
                  height="640"
                  loading="lazy"
                  decoding="async"
                />
                <div className="az-uneven-tile-scrim" aria-hidden="true" />
                <div className="az-uneven-tile-meta">
                  <span className="emoji-circle" aria-hidden="true">
                    {cat.emoji}
                  </span>
                  <div>
                    <h3 className="font-display text-2xl text-[var(--ivory)] leading-tight">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-[color-mix(in_srgb,var(--ivory)_84%,transparent)] mt-0.5">
                      {cat.note}
                    </p>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. CURATED COLLECTION GRID */}
      <section
        id="curated-collection"
        className="catalogue-wrap pt-2 scroll-mt-20"
        aria-labelledby="plates-heading"
      >
        <div className="catalogue-section-head">
          <div>
            <p className="specimen-stamp">✨ Current Release</p>
            <h2 id="plates-heading">
              Hand-finished <em>works</em> in stock.
            </h2>
            <p className="catalogue-section-note">
              Hover any plate for alternate angles, quick view specs, or instant bag placement.
            </p>
          </div>
          <Link to="/build-your-bundle" className="catalogue-hero-link">
            <span>🎁 Build Custom Gift Box</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div
          className="flex flex-wrap gap-2 mb-8"
          role="group"
          aria-label="Filter collection by category"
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
                <span aria-hidden="true" className="mr-1.5">
                  {CATEGORY_EMOJI[item.key] || '✨'}
                </span>
                <span>{item.key === 'all' ? 'All Works' : item.label}</span>
                <span className="ml-1.5 opacity-70">({countsByIndex[item.key] ?? 0})</span>
              </button>
            );
          })}
        </div>

        {status === 'loading' && (
          <ProductGridSkeleton count={4} cols="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
        )}

        {status === 'error' && (
          <div className="py-14 px-6 paper-box text-center" role="alert">
            <p className="mb-4 ink-soft">
              The catalogue is taking a moment to respond.
            </p>
            <button type="button" className="btn-outline" onClick={retry}>
              ↻ Reload Collection
            </button>
          </div>
        )}

        {status === 'ready' && visiblePlates.length > 0 && (
          <div className="az-product-grid">
            {visiblePlates.map((product, index) => (
              <ProductCard
                key={product?._id || product?.id || `plate-${index}`}
                product={product}
                index={index}
              />
            ))}
          </div>
        )}

        {status === 'ready' && visiblePlates.length === 0 && (
          <div className="py-12 px-6 paper-box text-center">
            <p className="font-display text-3xl mb-2">No pieces listed under this category yet.</p>
            <p className="text-sm mb-5 ink-soft">
              Return to all pieces or explore bridal ceremony suites.
            </p>
            <button type="button" className="btn-primary" onClick={() => setActiveIndex('all')}>
              Show All Works
            </button>
          </div>
        )}
      </section>

      {/* 4. SIGNATURE PIECE SPOTLIGHT WITH PARALLAX */}
      <section
        ref={spotlightRef}
        id="signature-spotlight"
        className="az-spotlight-band"
        aria-labelledby="spotlight-heading"
      >
        <div className="az-spotlight-inner">
          <div className="az-spotlight-media">
            <motion.img
              style={{ y: spotlightImageY }}
              src={
                signaturePiece
                  ? getProductImageSrc(signaturePiece)
                  : '/assets/jewellery_bridal_kundan_set_1796451479940.jpg'
              }
              alt={signaturePiece?.name || 'Signature Polki Kundan & Emerald Suite'}
              width="680"
              height="780"
              loading="lazy"
              className="scale-105"
            />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--champagne)] mb-3">
              {config.spotlightEyebrow}
            </p>

            <h2 id="spotlight-heading" className="font-display text-4xl md:text-5xl text-[var(--ivory)] leading-tight">
              {signaturePiece?.name || 'Nizam Kundan & Emerald Suite'}
            </h2>

            <p className="mt-4 text-[color-mix(in_srgb,var(--ivory)_84%,transparent)] leading-relaxed max-w-xl">
              {signaturePiece?.description ||
                'Hand-set uncut polki kundan stones nested in 24k foil bezels with emerald drops and a pivoting silk-tassel collar engineered to sit flat along the collarbone.'}
            </p>

            <dl className="grid grid-cols-3 gap-4 my-7 py-5 border-y border-[color-mix(in_srgb,var(--champagne)_24%,transparent)]">
              <div>
                <dt className="text-[11px] uppercase tracking-[0.16em] text-[var(--champagne)]">Alloy &amp; Stones</dt>
                <dd className="text-sm mt-1">{signatureSpecimen?.metal || '22k Antique Polish & Polki'}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.16em] text-[var(--champagne)]">Bench Weight</dt>
                <dd className="text-sm mt-1">{signatureSpecimen?.weight || '64.0 g balanced'}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.16em] text-[var(--champagne)]">PKR Price</dt>
                <dd className="text-base font-semibold text-[var(--champagne)] mt-1">
                  {formatPrice(signaturePiece?.price || 22500)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-5">
              {signaturePiece && (
                <button
                  type="button"
                  onClick={() => setQuickViewTarget(signaturePiece)}
                  className="btn-rosegold btn-shimmer"
                >
                  👁️ Inspect Signature Piece
                </button>
              )}
              <Link to="/try-on" className="btn-outline btn-outline-on-green">
                💎 Virtual Try-On →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. GIFT FINDER STUDIO */}
      <section
        id="gift-finder"
        className="az-gift-finder-band scroll-mt-20"
        aria-labelledby="gift-finder-heading"
      >
        <div className="max-w-[1380px] mx-auto px-4 md:px-9">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="specimen-stamp">🎁 Private Gift Finder</p>
              <h2 id="gift-finder-heading" className="font-display text-3xl md:text-5xl mt-1">
                Match by occasion, <em>budget</em> &amp; finish.
              </h2>
              <p className="catalogue-section-note">
                Choose the ceremony, PKR gift allocation, and gold tone for curated matches.
              </p>
            </div>
            {(giftOccasion !== 'all' || giftBudget !== 'any' || giftMetal !== 'any') && (
              <button
                type="button"
                onClick={() => {
                  setGiftOccasion('all');
                  setGiftBudget('any');
                  setGiftMetal('any');
                }}
                className="btn-outline"
              >
                Reset Finder
              </button>
            )}
          </div>

          <div className="paper-box bg-[var(--ivory)] p-6 md:p-8 mb-8 space-y-6">
            <div>
              <p className="label-caps mb-3">1. Choose Occasion</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Gift occasion">
                {GIFT_OCCASIONS.map((occ) => (
                  <button
                    key={occ.id}
                    type="button"
                    aria-pressed={giftOccasion === occ.id}
                    className={`chip ${giftOccasion === occ.id ? 'is-selected' : ''}`}
                    onClick={() => setGiftOccasion(occ.id)}
                  >
                    <span aria-hidden="true" className="mr-1.5">{occ.emoji}</span>
                    <span>{occ.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-4 border-t hairline-rule">
              <div>
                <p className="label-caps mb-3">2. Budget Range (PKR Only)</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Gift budget">
                  {GIFT_BUDGETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={giftBudget === b.id}
                      className={`chip ${giftBudget === b.id ? 'is-selected' : ''}`}
                      onClick={() => setGiftBudget(b.id)}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label-caps mb-3">3. Metal &amp; Stone Finish</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Metal finish">
                  {GIFT_METALS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={giftMetal === m.id}
                      className={`chip ${giftMetal === m.id ? 'is-selected' : ''}`}
                      onClick={() => setGiftMetal(m.id)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 mb-5">
            <p className="text-sm ink-soft" aria-live="polite">
              {giftMatches.isFallback
                ? `Showing ${giftMatches.items.length} closest studio recommendations:`
                : `Matched ${giftMatches.exactCount} ${giftMatches.exactCount === 1 ? 'piece' : 'pieces'} in PKR:`}
            </p>
            <Link to="/combos" className="catalogue-hero-link">
              <span>👑 Explore Bridal Suites</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {giftMatches.items.length > 0 ? (
            <div className="az-product-grid">
              {giftMatches.items.map((product, index) => (
                <ProductCard
                  key={product._id || `gift-${index}`}
                  product={product}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className="paper-box p-8 text-center text-sm ink-muted">
              Loading studio recommendations…
            </div>
          )}
        </div>
      </section>

      {/* 6. REVIEWS + RATING SUMMARY */}
      <section className="catalogue-wrap" aria-labelledby="reviews-heading">
        <div className="catalogue-section-head">
          <div>
            <p className="specimen-stamp">⭐ Collector Reviews</p>
            <h2 id="reviews-heading">
              Loved across <em>Lahore, Karachi &amp; Islamabad.</em>
            </h2>
          </div>
          <Link to="/collections" className="catalogue-hero-link">
            <span>View Full Catalogue</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="grid lg:grid-cols-[0.9fr_2fr] gap-6 items-start">
          <div className="paper-box p-6 space-y-4">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-5xl text-[var(--emerald)]">4.9</span>
              <div>
                <p className="text-sm" aria-label="4.9 out of 5 stars">⭐⭐⭐⭐⭐</p>
                <p className="text-xs ink-muted mt-0.5">Based on 184 verified studio orders</p>
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t hairline-rule">
              {RATING_BREAKDOWN.map((row) => (
                <div key={row.stars} className="flex items-center gap-2.5 text-xs">
                  <span className="w-8 ink-muted">{row.stars} ★</span>
                  <div className="flex-1 h-2 rounded-full bg-[var(--blush)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--emerald)] rounded-full"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right ink-muted">{row.pct}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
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
                    <span className="text-xs">{'⭐'.repeat(rev.rating)}</span>
                    <span className="catalogue-badge-green text-[10px]">✓ Verified</span>
                  </div>
                  <p className="text-sm ink-soft leading-relaxed">“{rev.body}”</p>
                </div>
                <div className="mt-5 pt-4 border-t hairline-rule flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--espresso)]">{rev.author}</p>
                    <p className="ink-muted">{rev.city}</p>
                  </div>
                  <Link
                    to={`/product/${rev.productSlug}`}
                    className="underline text-[var(--emerald)] hover:text-[var(--rose-gold)] text-right"
                  >
                    {rev.productName}
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. EDITORIAL GALLERY */}
      <section className="catalogue-wrap pt-2" aria-labelledby="gallery-heading">
        <div className="catalogue-section-head">
          <div>
            <p className="specimen-stamp">✨ @aurenza.atelier</p>
            <h2 id="gallery-heading">
              Studio styling &amp; <em>candlelight</em> plates.
            </h2>
          </div>
          <Link to="/lookbook" className="catalogue-hero-link">
            <span>Open 3D Lookbook</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="az-gallery-grid">
          {GALLERY_SHOTS.map((shot, idx) => (
            <motion.div
              key={shot.id}
              variants={folioFadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT_ONCE}
              custom={getStaggerDelay(idx, 0.04, 0.24)}
            >
              <Link to={shot.to} className="az-gallery-tile group">
                <img
                  src={shot.src}
                  alt={shot.caption}
                  width="360"
                  height="420"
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
      </section>

      <QuickViewModal
        product={quickViewTarget}
        specimen={quickViewTarget ? getPlateSpecimen(quickViewTarget, 0) : null}
        open={Boolean(quickViewTarget)}
        onClose={() => setQuickViewTarget(null)}
      />
    </main>
  );
};

export default Home;