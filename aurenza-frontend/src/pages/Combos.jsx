import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { Page, PageHeader, ProductGridSkeleton, EmptyState, EASE, pct } from '../components/ui/Primitives';
import { STORE_IMAGES, normalizeImage } from '../utils/productImages';
import { cachedFetch, getCachedSync } from '../utils/apiCache';

const COMBO_FALLBACKS = { eid: STORE_IMAGES.eid, mehndi: STORE_IMAGES.mehndi, nikkah: STORE_IMAGES.nikkah, wedding: STORE_IMAGES.wedding };

const EVENTS = [
  { key: '', label: 'All Occasions' },
  { key: 'eid', label: 'Eid Edit' },
  { key: 'mehndi', label: 'Mehndi' },
  { key: 'nikkah', label: 'Nikkah' },
  { key: 'wedding', label: 'Wedding Guest' },
];

const Combos = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const eventTag = searchParams.get('event') || '';
  const initialCombos = getCachedSync(`combos:${eventTag || 'all'}`);
  const [combos, setCombos] = useState(() => (Array.isArray(initialCombos) ? initialCombos : []));
  const [loading, setLoading] = useState(() => !initialCombos);
  const [addedId, setAddedId] = useState(null);
  const { addToCart } = useCart();

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `combos:${eventTag || 'all'}`;
    const cached = getCachedSync(cacheKey);
    if (cached) {
      setCombos(Array.isArray(cached) ? cached : []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    const q = eventTag ? `?eventTag=${eventTag}` : '';
    cachedFetch(cacheKey, () => api.get(`/combos${q}`).then((res) => res.data))
      .then((data) => !cancelled && setCombos(Array.isArray(data) ? data : []))
      .catch(() => !cancelled && !cached && setCombos([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [eventTag]);

  const handleAddCombo = (combo) => {
    const items = (combo.products || []).map((p) => p.product || p).filter((p) => p && p._id);
    if (!items.length) {
      toast('This suite requires choosing chain or bangle fit on its individual plates.');
      return;
    }
    items.forEach((p) => addToCart(p));
    setAddedId(combo._id);
    toast.success(`${combo.name} added to your bag`);
    setTimeout(() => setAddedId(null), 2000);
  };

  return (
    <Page>
      <PageHeader
        title="Occasion sets"
        text="Jewellery suites weighed and matched for Eid, Mehndi, Nikkah, and evening receptions."
      />

      <div className="flex gap-2 justify-center flex-wrap mb-12" role="tablist" aria-label="Occasions">
        {EVENTS.map((e) => {
          const active = eventTag === e.key;
          return (
            <button
              type="button"
              key={e.key || 'all'}
              role="tab"
              aria-selected={active}
              onClick={() => (e.key ? setSearchParams({ event: e.key }) : setSearchParams({}))}
              className="chip"
            >
              {e.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <ProductGridSkeleton count={3} cols="grid-cols-1 md:grid-cols-3" />
      ) : combos.length === 0 ? (
        <EmptyState
          title="No occasion suites listed here yet"
          text="Try another ceremony edit, or build your own three-piece box with 15% savings."
          to="/build-your-bundle"
          cta="Configure a bundle"
        />
      ) : (
        <motion.div layout className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
          <AnimatePresence mode="popLayout">
            {combos.map((combo, i) => {
              const off = pct(combo.originalPrice, combo.comboPrice);
              const added = addedId === combo._id;
              return (
                <motion.article
                  key={combo._id}
                  layout
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.5, ease: EASE, delay: i * 0.06 }}
                  className="group card-surface p-3 flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden paper-box">
                    <img
                      src={normalizeImage(combo.image) || COMBO_FALLBACKS[String(combo.eventTag || combo.event || '').toLowerCase()] || STORE_IMAGES.sets}
                      alt={combo.name || 'Aurenza jewellery set'}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    {off > 0 && (
                      <span className="absolute top-3 left-3 catalogue-badge-green">
                        Save {off}%
                      </span>
                    )}
                  </div>

                  <div className="pt-5 px-1 pb-2 flex flex-col flex-1">
                    {combo.eventTag && (
                      <p className="text-xs font-medium ink-muted capitalize mb-1">{combo.eventTag}</p>
                    )}
                    <h3 className="font-display text-2xl mb-2">{combo.name}</h3>
                    <p className="text-sm mb-5 flex-1 leading-relaxed ink-soft">
                      {combo.description}
                    </p>
                    <div className="flex items-baseline gap-3 mb-5">
                      <span className="text-lg font-medium">
                        Rs. {Number(combo.comboPrice || 0).toLocaleString('en-PK')}
                      </span>
                      {combo.originalPrice > combo.comboPrice && (
                        <span className="line-through text-sm ink-muted">
                          Rs. {Number(combo.originalPrice || 0).toLocaleString('en-PK')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddCombo(combo)}
                      className="btn-primary w-full"
                    >
                      {added ? 'Added to bag' : 'Add suite to bag'}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <div className="mt-16 card-surface p-8 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium ink-brass mb-1">Bespoke box</p>
          <h2 className="font-display text-2xl md:text-3xl mb-1">Prefer to assemble your own combination?</h2>
          <p className="text-sm ink-soft">
            Pair any 2, 3, or 5 pieces across our collection and receive up to 15% box savings automatically.
          </p>
        </div>
        <Link to="/build-your-bundle" className="btn-secondary shrink-0">
          Assemble a box <ArrowRight size={15} strokeWidth={1.5} />
        </Link>
      </div>
    </Page>
  );
};

export default Combos;