import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { Page, PageHeader, ProductGridSkeleton, EmptyState, EASE, pct } from '../components/ui/Primitives';
import { STORE_IMAGES, normalizeImage } from '../utils/productImages';

const COMBO_FALLBACKS = { eid: STORE_IMAGES.eid, mehndi: STORE_IMAGES.mehndi, nikkah: STORE_IMAGES.nikkah, wedding: STORE_IMAGES.wedding };

const EVENTS = [
  { key: '', label: 'All' },
  { key: 'eid', label: 'Eid' },
  { key: 'mehndi', label: 'Mehndi' },
  { key: 'nikkah', label: 'Nikkah' },
  { key: 'wedding', label: 'Wedding' },
];

const Combos = () => {
  const [combos, setCombos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addedId, setAddedId] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const eventTag = searchParams.get('event') || '';
  const { addToCart } = useCart();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = eventTag ? `?eventTag=${eventTag}` : '';
    api.get(`/combos${q}`)
      .then((res) => !cancelled && setCombos(res.data))
      .catch(() => !cancelled && setCombos([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [eventTag]);

  const handleAddCombo = (combo) => {
    // Works when the API returns populated products on the combo.
    const items = (combo.products || []).map((p) => p.product || p).filter((p) => p && p._id);
    if (!items.length) {
      toast('This combo can’t be added in one tap yet. Please add its pieces from the collection.', { icon: '💍' });
      return;
    }
    items.forEach((p) => addToCart(p));
    setAddedId(combo._id);
    toast.success(`${combo.name} added to your bag`);
    setTimeout(() => setAddedId(null), 2000);
  };

  return (
    <Page>
      <PageHeader title="Combo deals" text="Jewellery sets chosen for Eid, Mehndi, Nikkah and every celebration in between." />

      <div className="flex gap-1 justify-center flex-wrap mb-14" role="tablist" aria-label="Occasions">
        {EVENTS.map((e) => {
          const active = eventTag === e.key;
          return (
            <button
              key={e.key || 'all'}
              role="tab"
              aria-selected={active}
              onClick={() => (e.key ? setSearchParams({ event: e.key }) : setSearchParams({}))}
              className="relative px-6 py-2.5 text-sm rounded-full transition-colors"
              style={{ color: active ? 'var(--bg-primary)' : 'var(--text-secondary)', border: active ? '1px solid transparent' : '1px solid var(--border-subtle)' }}
            >
              {active && <motion.span layoutId="event-pill" className="absolute inset-0 rounded-full" style={{ background: 'var(--champagne-gold)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative">{e.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <ProductGridSkeleton count={3} cols="md:grid-cols-3" />
      ) : combos.length === 0 ? (
        <EmptyState title="No combos for this occasion yet" text="Check another occasion, or build your own set and still save." to="/build-your-bundle" cta="Build your own bundle" />
      ) : (
        <motion.div layout className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence mode="popLayout">
            {combos.map((combo, i) => {
              const off = pct(combo.originalPrice, combo.comboPrice);
              const added = addedId === combo._id;
              return (
                <motion.article
                  key={combo._id}
                  layout
                  initial={{ opacity: 0, y: 32 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.6, ease: EASE, delay: i * 0.07 }}
                  className="group card-surface rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden" style={{ background: 'var(--bg-tertiary)' }}>
                    <img src={normalizeImage(combo.image) || COMBO_FALLBACKS[String(combo.eventTag || combo.event || '').toLowerCase()] || STORE_IMAGES.sets} alt={combo.name || 'Aurenza jewellery set'} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110" />
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{ background: 'linear-gradient(transparent 50%, rgba(0,0,0,.45))' }} />
                    {off > 0 && (
                      <span className="absolute top-4 left-4 text-xs px-3 py-1 rounded-full font-medium" style={{ background: 'var(--champagne-gold)', color: 'var(--bg-primary)' }}>
                        Save {off}%
                      </span>
                    )}
                    {combo.eventTag && (
                      <span className="absolute top-4 right-4 text-xs px-3 py-1 rounded-full capitalize backdrop-blur-md" style={{ background: 'rgba(0,0,0,.45)', border: '1px solid var(--border-gold)' }}>
                        {combo.eventTag}
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex flex-col flex-1">
                    <h3 className="font-display text-2xl mb-2">{combo.name}</h3>
                    <p className="text-sm mb-5 flex-1" style={{ color: 'var(--text-secondary)' }}>{combo.description}</p>
                    <div className="flex items-baseline gap-3 mb-5">
                      <span className="text-xl" style={{ color: 'var(--text-gold)' }}>Rs. {combo.comboPrice.toLocaleString()}</span>
                      <span className="line-through text-sm" style={{ color: 'var(--text-muted)' }}>Rs. {combo.originalPrice.toLocaleString()}</span>
                    </div>
                    <motion.button whileTap={{ scale: 0.97 }} onClick={() => handleAddCombo(combo)} className="btn-primary w-full relative overflow-hidden">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span key={added ? 'ok' : 'add'} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.2 }} className="block">
                          {added ? '✓ Added to bag' : 'Add combo to bag'}
                        </motion.span>
                      </AnimatePresence>
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </Page>
  );
};

export default Combos;