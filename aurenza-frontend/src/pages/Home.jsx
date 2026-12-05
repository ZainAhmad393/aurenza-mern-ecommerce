import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiArrowRight,
  FiAward,
  FiCamera,
  FiCreditCard,
  FiGift,
  FiHeart,
  FiShield,
  FiTruck,
} from 'react-icons/fi';

import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ui/Primitives';
import { STORE_IMAGES, getProductImageSrc, normalizeImage } from '../utils/productImages';
import LookbookHero from '../components/lookbook/LookbookHero';

const HERO_IMAGE = STORE_IMAGES.hero;
const EDITORIAL_IMAGE = STORE_IMAGES.editorial;

const CATEGORY_FALLBACKS = [
  { name: 'Earrings', note: 'Little details. Big impact.', image: '/assets/category-earrings-banner.webp' },
  { name: 'Necklaces', note: 'The finishing touch.', image: '/assets/category-necklaces-banner.webp' },
  { name: 'Bracelets', note: 'Made to be layered.', image: '/assets/category-bracelets-banner.webp' },
  { name: 'Jewellery Sets', note: 'For the moments that matter.', image: '/assets/category-sets-banner.webp' },
];

const OCCASIONS = [
  { key: 'eid', name: 'Eid Edit', note: 'For the family photographs', image: STORE_IMAGES.eid },
  { key: 'mehndi', name: 'Mehndi', note: 'Colour, sparkle, celebration', image: STORE_IMAGES.mehndi },
  { key: 'nikkah', name: 'Nikkah', note: 'A little something timeless', image: STORE_IMAGES.nikkah },
  { key: 'wedding', name: 'Wedding Guest', note: 'Arrive beautifully finished', image: STORE_IMAGES.wedding },
];

const TRUST_ITEMS = [
  { Icon: FiAward, title: 'Thoughtful design', note: 'Chosen for the details' },
  { Icon: FiTruck, title: 'Nationwide dispatch', note: 'Tracked delivery across Pakistan' },
  { Icon: FiCreditCard, title: 'Flexible payments', note: 'Cash on delivery & bank transfer' },
  { Icon: FiShield, title: 'Shopping made simple', note: 'Clear product & order details' },
];

const toList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.categories)) return data.categories;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.products)) return data.data.products;
  if (Array.isArray(data?.data?.categories)) return data.data.categories;
  return [];
};

const getCategoryId = (product) => {
  const category = product?.category;
  if (category && typeof category === 'object') return category._id || category.id || '';
  return category || '';
};

const ArrowLink = ({ to, children }) => (
  <Link to={to} className="az-text-link">
    {children}
    <FiArrowRight size={14} aria-hidden="true" />
  </Link>
);

const SectionHeader = ({ eyebrow, title, note, to, linkText = 'Explore all', id }) => (
  <div className="az-section-head">
    <div>
      <p className="label-caps">{eyebrow}</p>
      <h2 id={id} className="az-section-title">{title}</h2>
      {note && <p className="az-section-note">{note}</p>}
    </div>
    {to && <ArrowLink to={to}>{linkText}</ArrowLink>}
  </div>
);

const TrustStrip = memo(function TrustStrip() {
  return (
    <section className="az-trust-row" aria-label="Why shop Aurenza">
      {TRUST_ITEMS.map(({ Icon, title, note }) => (
        <div className="az-trust-item" key={title}>
          <span className="az-trust-icon">
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span>
            <span className="az-trust-title block">{title}</span>
            <span className="az-trust-text block">{note}</span>
          </span>
        </div>
      ))}
    </section>
  );
});

const Home = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [activeCategory, setActiveCategory] = useState('');
  const [storeContent, setStoreContent] = useState([]);

  useEffect(() => {
    api
      .get('/content')
      .then((r) => setStoreContent(Array.isArray(r.data) ? r.data : []))
      .catch(() => setStoreContent([]));
  }, []);

  useEffect(() => {
    document.title = 'Aurenza | Jewellery for your moments';
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setStatus('loading');

    const load = async () => {
      try {
        const [featuredResult, allResult, categoryResult] = await Promise.all([
          api.get('/products?featured=true', { signal: controller.signal }).catch(() => null),
          api.get('/products', { signal: controller.signal }),
          api.get('/categories', { signal: controller.signal }).catch(() => null),
        ]);

        if (!active || controller.signal.aborted) return;

        const featured = toList(featuredResult?.data);
        const all = toList(allResult?.data);
        const categoryList = toList(categoryResult?.data);

        const productIds = new Set(featured.map((p) => p?._id || p?.id));
        const remaining = all.filter((p) => {
          const id = p?._id || p?.id;
          return !id || !productIds.has(id);
        });

        setProducts([...featured, ...remaining]);
        setCategories(categoryList);
        setStatus('ready');
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        console.error('Unable to load Aurenza products:', error);
        setStatus('error');
      }
    };

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((v) => v + 1), []);

  const categoryItems = useMemo(() => {
    if (!categories.length) return CATEGORY_FALLBACKS;
    return categories.slice(0, 4).map((category, index) => {
      const matching = products.filter(
        (p) => getCategoryId(p) === (category?._id || category?.id)
      );
      const fallback = CATEGORY_FALLBACKS[index % CATEGORY_FALLBACKS.length];
      const cover =
        normalizeImage(category?.image) ||
        fallback.image ||
        matching.map((p) => getProductImageSrc(p)).find(Boolean) ||
        STORE_IMAGES.earrings;

      return {
        ...category,
        name: category?.name || fallback.name,
        note: matching.length ? `${matching.length} pieces to discover` : 'Explore the edit',
        image: cover,
      };
    });
  }, [categories, products]);

  const categoryTabs = useMemo(() => {
    const usedIds = new Set(products.map(getCategoryId));
    return categories.filter((c) => usedIds.has(c?._id || c?.id)).slice(0, 4);
  }, [categories, products]);

  const featuredProducts = useMemo(() => {
    const list = activeCategory
      ? products.filter((p) => getCategoryId(p) === activeCategory)
      : products;
    return list.slice(0, 8);
  }, [products, activeCategory]);

  const classicHero = (
    <section className="az-hero">
      <div className="az-hero-inner">
        <motion.div
          className="az-hero-copy"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="label-caps az-hero-kicker">The Aurenza edit</p>
          <h1 className="az-hero-title">
            Jewellery<br />for your<br /><em>moments.</em>
          </h1>
          <p className="az-hero-lead">
            The finishing touch that makes a moment feel like yours. Discover
            thoughtfully chosen pieces for everyday elegance, celebrations and
            everything in between.
          </p>
          <div className="az-hero-ctas">
            <Link to="/collections" className="btn-primary">
              Shop the collection <FiArrowRight size={15} />
            </Link>
            <Link to="/combos" className="btn-outline">
              Shop occasion sets
            </Link>
          </div>
          <div className="az-hero-note">
            <span><FiHeart size={13} aria-hidden="true" /> Made to be worn and loved</span>
            <span><FiGift size={13} aria-hidden="true" /> Easy gifting</span>
          </div>
        </motion.div>

        <motion.div
          className="az-hero-visual"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="az-hero-image">
            <img
              src={HERO_IMAGE}
              alt="Gold jewellery in warm natural light"
              fetchPriority="high"
              decoding="async"
            />
            <span className="az-image-caption">The details make the moment</span>
          </div>
          <div className="az-hero-stamp" aria-label="Designed for your moments">
            <small>Designed for</small>
            <strong>Your</strong>
            <strong>moments</strong>
            <small>Curated Edit</small>
          </div>
        </motion.div>
      </div>
    </section>
  );

  return (
    <main id="main" className="az-home">
      {storeContent
        .filter((c) => c.key === 'homepage-announcement' && c.isPublished && c.body)
        .map((c) => (
          <div
            key={c._id}
            className="px-5 py-3 text-center text-sm"
            style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-subtle)' }}
          >
            {c.title && <strong className="mr-2">{c.title}</strong>}
            {c.body}
          </div>
        ))}

      <LookbookHero fallback={classicHero} />

      <div className="px-0 md:px-8">
        <TrustStrip />
      </div>

      <section className="az-section" aria-labelledby="category-heading">
        <SectionHeader
          eyebrow="Find your style"
          title="A little something for every you."
          id="category-heading"
          note="Start with the pieces you reach for most, then find the ones that make an entrance."
          to="/collections"
          linkText="View all jewellery"
        />
        <div className="az-category-grid">
          {categoryItems.map((category, index) => {
            const categoryId = category?._id || category?.id;
            return (
              <Link
                key={categoryId || category.name}
                className="az-category-card"
                to={
                  categoryId
                    ? `/collections?category=${encodeURIComponent(categoryId)}`
                    : '/collections'
                }
              >
                <div className="az-category-photo">
                  <img src={category.image} alt={category.name} loading="lazy" decoding="async" />
                  <span className="az-category-index">0{index + 1} / 04</span>
                </div>
                <div className="az-category-label">
                  <div>
                    <strong>{category.name}</strong>
                    <span>{category.note}</span>
                  </div>
                  <span className="az-category-arrow">
                    <FiArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="az-featured" aria-labelledby="featured-heading">
        <div className="az-section">
          <SectionHeader
            eyebrow="Consider this your sign"
            title="Pieces worth a second look."
            id="featured-heading"
            note="A considered selection of customer favourites and new finds."
            to="/collections"
            linkText="Shop all pieces"
          />

          {categoryTabs.length > 1 && (
            <div className="az-tabs" role="tablist" aria-label="Filter featured products">
              <button
                type="button"
                className="chip"
                role="tab"
                aria-selected={!activeCategory}
                onClick={() => setActiveCategory('')}
              >
                Everything
              </button>
              {categoryTabs.map((category) => {
                const categoryId = category?._id || category?.id;
                return (
                  <button
                    type="button"
                    key={categoryId}
                    className="chip"
                    role="tab"
                    aria-selected={activeCategory === categoryId}
                    onClick={() => setActiveCategory(categoryId)}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          )}

          {status === 'loading' && (
            <div className="mt-8">
              <ProductGridSkeleton count={4} cols="grid-cols-2 md:grid-cols-4" />
            </div>
          )}

          {status === 'error' && (
            <div className="py-14 text-center" role="alert">
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                Our collection is taking a moment to load.
              </p>
              <button type="button" className="btn-outline" onClick={retry}>
                Try again
              </button>
            </div>
          )}

          {status === 'ready' && featuredProducts.length > 0 && (
            <div className="az-product-grid mt-8">
              {featuredProducts.map((product, index) => (
                <ProductCard
                  key={product?._id || product?.id || `product-${index}`}
                  product={product}
                />
              ))}
            </div>
          )}

          {status === 'ready' && featuredProducts.length === 0 && (
            <div className="py-14 text-center">
              <p style={{ color: 'var(--text-secondary)' }}>New pieces are on their way.</p>
              <Link to="/collections" className="az-text-link mt-4">
                Explore the collection <FiArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="az-section" aria-label="Aurenza design philosophy">
        <div className="az-editorial">
          <div className="az-editorial-image">
            <img
              src={EDITORIAL_IMAGE}
              alt="Gold jewellery styled in a soft, sunlit setting"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="az-editorial-copy">
            <p className="label-caps">Wear the feeling</p>
            <h2>Not just what you wear. How it makes you feel.</h2>
            <p>
              From everyday favourites to celebration-ready details, Aurenza is
              about finding the pieces that feel like you — personal, expressive
              and easy to make your own.
            </p>
            <Link to="/collections" className="btn-primary">
              Find your next favourite <FiArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      <section className="az-section" aria-labelledby="occasion-heading">
        <SectionHeader
          eyebrow="Made for the calendar — and the unplanned"
          title="Dress the occasion."
          id="occasion-heading"
          note="The right set has a way of bringing the whole look together."
          to="/combos"
          linkText="Explore all sets"
        />
        <div className="az-occasion-grid">
          {OCCASIONS.map((occasion) => (
            <Link
              to={`/combos?event=${encodeURIComponent(occasion.key)}`}
              key={occasion.key}
              className="az-occasion-card"
            >
              <img
                src={occasion.image}
                alt={`${occasion.name} jewellery edit`}
                loading="lazy"
                decoding="async"
              />
              <span className="az-occasion-info">
                <strong>{occasion.name}</strong>
                <span>{occasion.note}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="az-section" aria-label="Personalised shopping">
        <div className="az-service-grid">
          <div className="az-service-card az-service-tryon">
            <span className="az-service-icon">
              <FiCamera size={19} aria-hidden="true" />
            </span>
            <p className="label-caps">A little preview</p>
            <h3>Try it on, your way.</h3>
            <p>
              Explore our virtual try-on experience and preview selected pieces
              on your own photo before deciding.
            </p>
            <ArrowLink to="/try-on">Explore virtual try-on</ArrowLink>
          </div>

          <div className="az-service-card az-service-bundle">
            <span className="az-service-icon">
              <FiGift size={19} aria-hidden="true" />
            </span>
            <p className="label-caps">Your own combination</p>
            <h3>Build a set that feels like you.</h3>
            <p>
              Mix your favourite pieces into one look. Make gifting more
              personal or give your occasion outfit a finishing touch.
            </p>
            <ArrowLink to="/build-your-bundle">Build your bundle</ArrowLink>
          </div>
        </div>
      </section>

      <section className="az-newsletter" aria-label="Discover Aurenza">
        <p className="label-caps">The Aurenza edit</p>
        <h2>Find the detail that feels like you.</h2>
        <p>
          Explore thoughtful pieces, occasion edits and easy combinations — all
          in one place.
        </p>
        <Link to="/collections" className="az-text-link">
          Discover the collection <FiArrowRight size={14} />
        </Link>
      </section>
    </main>
  );
};

export default Home;