import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ui/Primitives';
import {
  INDEX_CATEGORIES,
  filterProductsByIndex,
  getProductCategoryKey,
} from '../utils/cataloguePlates';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import {
  ATELIER_EASE,
  VIEWPORT_ONCE,
  folioClipReveal,
  folioFadeUp,
  getStaggerDelay,
} from '../utils/motionPresets';

const HERO_PLATE_IMAGE = '/assets/aurenza-hero-necklace-pearls.webp';
const MAKERS_PORTRAIT = '/assets/aurenza-editorial-jewellery-styling.webp';

const BENCH_SCRAPBOOK = [
  {
    src: '/assets/jewellery_solstice_pendant_1796451477988.jpg',
    stamp: 'Bench study 01 · Casting',
    note: 'Sun crest wax carved twice until the coin edge sat sharp under thumb.',
    tiltClass: 'tilt-1',
    targetRotate: -1.6,
  },
  {
    src: '/assets/pearl-drop-earrings.webp',
    stamp: 'Bench study 02 · Matching',
    note: 'Pairing baroque freshwater drops takes a whole morning by north window light.',
    tiltClass: 'tilt-2',
    targetRotate: 1.3,
  },
  {
    src: '/assets/golden-hour-bangles.webp',
    stamp: 'Bench study 03 · Satin buff',
    note: 'Fine brass wire brush takes down the mirror shine to warm kitchen-butter gold.',
    tiltClass: 'tilt-3',
    targetRotate: -0.9,
  },
  {
    src: '/assets/jewellery_bridal_kundan_set_1796451479940.jpg',
    stamp: 'Bench study 04 · Foil bezel',
    note: 'Pure 24k foil tucked tight around uncut polki so stones never rattle.',
    tiltClass: 'tilt-4',
    targetRotate: 1.7,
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

  useEffect(() => {
    document.title = 'AURENZA — The Atelier Catalogue';
  }, []);

  useEffect(() => {
    cachedFetch('content:public', () => api.get('/content').then((r) => r.data))
      .then((data) => setStoreContent(normalizeApiList(data)))
      .catch(() => setStoreContent([]));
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

  return (
    <main id="main" className="catalogue-main">
      {storeContent
        .filter((c) => c.key === 'homepage-announcement' && c.isPublished && c.body)
        .map((c) => (
          <motion.div
            key={c._id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: ATELIER_EASE }}
            className="catalogue-announcement"
          >
            {c.title && (
              <strong className="mr-2 uppercase tracking-[0.16em] ink-oxblood">
                {c.title}
              </strong>
            )}
            <span>{c.body}</span>
          </motion.div>
        ))}

      {/* 1. Asymmetric Offset Editorial Hero */}
      <section className="catalogue-hero" aria-label="Workshop frontispiece">
        <div className="catalogue-hero-copy">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.72, ease: ATELIER_EASE }}
            className="catalogue-hero-rule"
          />

          <motion.div
            className="catalogue-hero-issue"
            variants={folioFadeUp}
            initial="hidden"
            animate="visible"
            custom={0.05}
          >
            <span className="specimen-stamp">Issue IV · Lahore bench archive</span>
            <span className="label-caps">2026 Edition</span>
          </motion.div>

          <motion.h1
            className="catalogue-hero-title"
            variants={folioFadeUp}
            initial="hidden"
            animate="visible"
            custom={0.14}
          >
            Gold shaped by hand, <em>measured</em> for quiet <em>weight.</em>
          </motion.h1>

          <motion.p
            className="catalogue-hero-lead"
            variants={folioFadeUp}
            initial="hidden"
            animate="visible"
            custom={0.22}
          >
            A printed-style record of small-batch brass, pearl, and polki kundan pieces made at our Lahore workbench. Each plate notes its alloy, gram weight, and how it sits on the body.
          </motion.p>

          <motion.a
            href="#plates-index"
            className="catalogue-hero-link"
            variants={folioFadeUp}
            initial="hidden"
            animate="visible"
            custom={0.3}
          >
            <span>Browse the plates</span>
            <span aria-hidden="true">→</span>
          </motion.a>
        </div>

        <figure className="catalogue-hero-plate">
          <motion.div
            className="catalogue-hero-frame"
            variants={folioClipReveal}
            initial="hidden"
            animate="visible"
            custom={0.12}
          >
            <img
              src={HERO_PLATE_IMAGE}
              alt="Freshwater pearl collar and brushed gold drop earrings laid on cotton cloth"
              width="1200"
              height="1296"
              fetchpriority="high"
              decoding="async"
            />
          </motion.div>
          <motion.figcaption
            className="catalogue-caption-overlap"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.62, delay: 0.34, ease: ATELIER_EASE }}
          >
            <span className="specimen-stamp block mb-1">Frontispiece · Plate 00</span>
            Freshwater pearl strands beside brushed 18k drops, photographed in late afternoon window light before boxing.
          </motion.figcaption>
        </figure>
      </section>

      {/* 2. Numbered Index Strip */}
      <section id="plates-index" className="index-strip-band scroll-mt-16" aria-label="Catalogue index">
        <div className="index-strip no-scrollbar" role="group" aria-label="Filter plates by index">
          {INDEX_CATEGORIES.map((item) => {
            const isActive = activeIndex === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className="index-tab"
                aria-pressed={isActive}
                onClick={() => setActiveIndex(item.key)}
              >
                <span className="index-tab-num">{item.number}</span>
                <span className="index-tab-name">{item.label}</span>
                <span className="index-tab-count">
                  ({countsByIndex[item.key] ?? 0})
                </span>
                {isActive && (
                  <motion.span
                    layoutId="index-active-rule"
                    className="index-tab-active-rule"
                    transition={{ duration: 0.32, ease: ATELIER_EASE }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Uneven Grid of Numbered Specimen Plates */}
      <section className="catalogue-wrap" aria-labelledby="plates-heading">
        <motion.div
          className="catalogue-section-head"
          variants={folioFadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          custom={0}
        >
          <div>
            <p className="specimen-stamp">Specimen plates</p>
            <h2 id="plates-heading">
              Numbered <em>works</em> from the current bench run.
            </h2>
            <p className="catalogue-section-note">
              Every piece carries its own workshop plate, alloy composition, gram scale weight, and honest clasp size.
            </p>
          </div>
          <Link to="/collections" className="catalogue-hero-link">
            <span>Open full archive</span>
            <span aria-hidden="true">→</span>
          </Link>
        </motion.div>

        {status === 'loading' && (
          <ProductGridSkeleton count={4} cols="grid-cols-1 md:grid-cols-2 lg:grid-cols-4" />
        )}

        {status === 'error' && (
          <div className="py-14 px-6 paper-box" role="alert">
            <p className="mb-4 ink-soft">
              The workshop ledger is taking a moment to respond.
            </p>
            <button type="button" className="btn-outline" onClick={retry}>
              Reload plates
            </button>
          </div>
        )}

        {status === 'ready' && visiblePlates.length > 0 && (
          <motion.div
            key={activeIndex}
            initial={{ opacity: 0.35, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, ease: ATELIER_EASE }}
            className="plate-grid"
          >
            {visiblePlates.map((product, index) => (
              <ProductCard
                key={product?._id || product?.id || `plate-${index}`}
                product={product}
                index={index}
              />
            ))}
          </motion.div>
        )}

        {status === 'ready' && visiblePlates.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: ATELIER_EASE }}
            className="py-12 px-6 paper-box"
          >
            <p className="font-display text-3xl mb-2">No plates filed under that index yet.</p>
            <p className="text-sm mb-5 ink-soft">
              Return to all plates or inspect bespoke sets in the occasion ledger.
            </p>
            <button type="button" className="btn-primary" onClick={() => setActiveIndex('all')}>
              Show all plates
            </button>
          </motion.div>
        )}
      </section>

      {/* 4. Full-Bleed Pull-Quote Section */}
      <section className="pull-quote-band" aria-label="Workshop note on balance">
        <div className="pull-quote-inner">
          <motion.div
            variants={folioFadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            custom={0}
          >
            <p className="label-caps">Bench Rule 03</p>
            <p className="pull-quote-note">
              Recorded during trial fittings for Zara and Meher, spring batch.
            </p>
          </motion.div>

          <div>
            <motion.blockquote
              className="pull-quote-text"
              variants={folioFadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT_ONCE}
              custom={0.1}
            >
              “A good clasp should feel like a <em>quiet promise</em>—noticed once at dawn, <em>forgotten</em> until you unfasten it at night.”
            </motion.blockquote>

            <motion.div
              className="pull-quote-cite"
              variants={folioFadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={VIEWPORT_ONCE}
              custom={0.2}
            >
              <span>Balance &amp; counterweight standard · Lahore workshop</span>
              <div className="flex flex-wrap gap-6">
                <Link
                  to="/lookbook"
                  className="catalogue-hero-link catalogue-hero-link--on-green"
                >
                  <span>Inspect 3D tray</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  to="/try-on"
                  className="catalogue-hero-link catalogue-hero-link--on-green"
                >
                  <span>Try portrait scale</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 5. "From the bench" Tilted Scrapbook */}
      <section className="bench-scrapbook" aria-labelledby="bench-heading">
        <div className="catalogue-wrap">
          <motion.div
            className="catalogue-section-head"
            variants={folioFadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            custom={0}
          >
            <div>
              <p className="specimen-stamp">From the bench</p>
              <h2 id="bench-heading">
                Process notes, <em>scratches</em>, and wet clay proofs.
              </h2>
              <p className="catalogue-section-note">
                Snapshots taped to the cutting table between casting, silk knotting, and hand buffing.
              </p>
            </div>
            <Link to="/build-your-bundle" className="catalogue-hero-link">
              <span>Assemble a box</span>
              <span aria-hidden="true">→</span>
            </Link>
          </motion.div>

          <div className="bench-grid">
            {BENCH_SCRAPBOOK.map((entry, idx) => (
              <motion.figure
                key={entry.stamp}
                className={`bench-card m-0 ${entry.tiltClass}`}
                initial={{ opacity: 0, y: 22, rotate: entry.targetRotate * 1.9 }}
                whileInView={{ opacity: 1, y: 0, rotate: entry.targetRotate }}
                whileHover={{ y: -4, rotate: 0, transition: { duration: 0.25, ease: ATELIER_EASE } }}
                viewport={VIEWPORT_ONCE}
                transition={{ duration: 0.62, delay: getStaggerDelay(idx, 0.08, 0.32), ease: ATELIER_EASE }}
              >
                <div className="bench-photo">
                  <img
                    src={entry.src}
                    alt={entry.note}
                    width="480"
                    height="528"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <span className="bench-stamp">{entry.stamp}</span>
                <figcaption className="bench-note">{entry.note}</figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Maker's Note & Handwritten Signature */}
      <section className="catalogue-wrap" aria-labelledby="makers-heading">
        <div className="makers-letter">
          <motion.div
            className="makers-letter-copy"
            variants={folioFadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            custom={0}
          >
            <p className="specimen-stamp">A word from the maker</p>
            <h2 id="makers-heading">
              Why we keep editions <em>small</em> and labelled by weight.
            </h2>
            <p className="makers-letter-body">
              Most jewellery online hides behind bright lighting and vague names. In our workshop off Gulberg, we weigh every pair of jhumkas on a brass scale before we ever photograph them, because four extra grams makes the difference between wearing earrings all evening or slipping them into a handbag by nine.
            </p>
            <p className="makers-letter-body mt-4">
              Each piece in this catalogue is cast in short runs, satin-finished by hand so the 18k and 22k gold tones never glare like plastic, and packed in unbleached cotton pouches with a hand-stamped plate card. If a chain length feels off by an inch, send it back within seven days and we will solder a fresh extender for you.
            </p>

            <div className="overflow-hidden">
              <motion.p
                className="makers-signature"
                initial={{ opacity: 0, clipPath: 'inset(0% 92% 0% 0%)' }}
                whileInView={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: 0.9, delay: 0.12, ease: ATELIER_EASE }}
              >
                Zainab Tariq
              </motion.p>
            </div>
            <p className="label-caps">Head bench jeweller · Lahore</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/combos" className="btn-primary">
                View occasion suites
              </Link>
              <Link to="/track-order" className="btn-outline">
                Track a parcel
              </Link>
            </div>
          </motion.div>

          <motion.figure
            className="makers-portrait m-0"
            variants={folioClipReveal}
            initial="hidden"
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            custom={0.1}
          >
            <img
              src={MAKERS_PORTRAIT}
              alt="Detail study of hand-set pearls and antique gold finishing in the Aurenza studio"
              width="860"
              height="1075"
              loading="lazy"
              decoding="async"
            />
          </motion.figure>
        </div>
      </section>
    </main>
  );
};

export default Home;