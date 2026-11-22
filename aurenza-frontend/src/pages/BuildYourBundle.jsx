import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiCheck, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getProductImageSrc } from '../utils/productImages';
import { Page, PageHeader, AnimatedPrice, ProductGridSkeleton, EASE } from '../components/ui/Primitives';

const TIERS = [
  { count: 2, off: 5 },
  { count: 3, off: 10 },
  { count: 5, off: 15 },
];

const BuildYourBundle = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/products').then((res) => { const data = res.data; setProducts(Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : Array.isArray(data?.data) ? data.data : Array.isArray(data?.data?.products) ? data.data.products : []); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const selectedIds = useMemo(() => new Set(selected.map((p) => p._id)), [selected]);

  const toggle = (product) =>
    setSelected((prev) => (prev.some((p) => p._id === product._id) ? prev.filter((p) => p._id !== product._id) : [...prev, product]));

  const originalTotal = selected.reduce((sum, p) => sum + Number(p.price || 0), 0);
  const discount = [...TIERS].reverse().find((t) => selected.length >= t.count)?.off || 0;
  const finalTotal = Math.round(originalTotal * (1 - discount / 100));
  const saved = originalTotal - finalTotal;
  const nextTier = TIERS.find((t) => selected.length < t.count);
  const progress = Math.min(selected.length / TIERS[TIERS.length - 1].count, 1);

  const handleCreateBundle = async () => {
    if (!user) return toast.error('Please log in to build a bundle');
    if (selected.length < 2) return toast.error('Pick at least 2 pieces to build a bundle');
    setSubmitting(true);
    try {
      await api.post('/bundles', { items: selected.map((p) => ({ productId: p._id, quantity: 1 })) });
      toast.success('Bundle added. Taking you to your bag…');
      navigate('/cart');
    } catch {
      toast.error('We couldn’t create your bundle. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page className="pb-48">
      <PageHeader title="Build your own bundle" text="Choose 2 or more pieces and the discount applies automatically." />

      {/* Tier progress */}
      <div className="max-w-2xl mx-auto mb-14">
        <div className="relative h-1.5 rounded-full" style={{ background: 'var(--bg-tertiary)' }}>
          <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: 'linear-gradient(90deg, var(--champagne-gold), var(--text-gold))' }} animate={{ width: `${progress * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
          {TIERS.map((t) => {
            const reached = selected.length >= t.count;
            return (
              <div key={t.count} className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center" style={{ left: `${(t.count / 5) * 100}%` }}>
                <motion.span animate={{ scale: reached ? 1.15 : 1 }} className="w-6 h-6 rounded-full flex items-center justify-center text-[10px]" style={{ background: reached ? 'var(--champagne-gold)' : 'var(--bg-secondary)', border: '1px solid var(--border-gold)', color: reached ? 'var(--bg-primary)' : 'var(--text-muted)' }}>
                  {reached ? <FiCheck /> : t.count}
                </motion.span>
                <span className="absolute top-8 text-xs whitespace-nowrap" style={{ color: reached ? 'var(--text-gold)' : 'var(--text-muted)' }}>{t.off}% off</span>
              </div>
            );
          })}
        </div>
        <p className="text-center text-sm mt-14" style={{ color: 'var(--text-secondary)' }} aria-live="polite">
          {nextTier
            ? `Add ${nextTier.count - selected.length} more ${nextTier.count - selected.length === 1 ? 'piece' : 'pieces'} to unlock ${nextTier.off}% off`
            : 'Top discount unlocked — 15% off your bundle'}
        </p>
      </div>

      {loading ? (
        <ProductGridSkeleton cols="grid-cols-2 md:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {products.map((p, i) => {
            const isSelected = selectedIds.has(p._id);
            return (
              <motion.button
                key={p._id}
                onClick={() => toggle(p)}
                aria-pressed={isSelected}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, ease: EASE, delay: (i % 4) * 0.05 }}
                whileTap={{ scale: 0.97 }}
                className="group relative text-left rounded-2xl overflow-hidden card-surface"
                style={{ boxShadow: isSelected ? '0 0 0 2px var(--champagne-gold), 0 12px 40px -12px rgba(212,175,55,.35)' : undefined, transition: 'box-shadow .3s' }}
              >
                <div className="relative aspect-square overflow-hidden" style={{ background: 'var(--bg-tertiary)' }}>
                  <img src={getProductImageSrc(p)} alt={p.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <AnimatePresence>
                    {isSelected && (
                      <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }} className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'var(--champagne-gold)', color: 'var(--bg-primary)' }}>
                        <FiCheck />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="p-4">
                  <p className="text-sm truncate">{p.name}</p>
                  <p className="text-sm" style={{ color: 'var(--text-gold)' }}>Rs. {p.price.toLocaleString()}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Bundle dock */}
      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="fixed bottom-4 inset-x-4 z-30 max-w-5xl mx-auto rounded-2xl p-4 md:p-5 backdrop-blur-xl"
            style={{ background: 'color-mix(in srgb, var(--card-bg) 94%, transparent)', border: '1px solid var(--border-gold)', boxShadow: '0 20px 60px -10px rgba(0,0,0,.6)' }}
          >
            <div className="flex items-center gap-5 flex-wrap justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex -space-x-3">
                  <AnimatePresence initial={false}>
                    {selected.slice(0, 5).map((p) => (
                      <motion.button
                        layout
                        key={p._id}
                        onClick={() => toggle(p)}
                        aria-label={`Remove ${p.name}`}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="group/thumb relative w-11 h-11 rounded-full overflow-hidden"
                        style={{ border: '2px solid var(--card-bg)' }}
                      >
                        <img src={getProductImageSrc(p)} alt="" className="w-full h-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover/thumb:opacity-100 transition-opacity"><FiX /></span>
                      </motion.button>
                    ))}
                  </AnimatePresence>
                  {selected.length > 5 && <span className="w-11 h-11 rounded-full flex items-center justify-center text-xs" style={{ background: 'var(--bg-tertiary)', border: '2px solid var(--card-bg)' }}>+{selected.length - 5}</span>}
                </div>
                <div className="min-w-0">
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {selected.length} {selected.length === 1 ? 'piece' : 'pieces'}{discount > 0 && ` · ${discount}% off`}
                  </p>
                  <p className="text-lg flex items-baseline gap-2">
                    <span style={{ color: 'var(--text-gold)' }}><AnimatedPrice value={finalTotal} /></span>
                    {discount > 0 && <span className="line-through text-sm" style={{ color: 'var(--text-muted)' }}>Rs. {originalTotal.toLocaleString()}</span>}
                  </p>
                  {saved > 0 && <p className="text-xs" style={{ color: 'var(--text-gold)' }}>You save Rs. {saved.toLocaleString()}</p>}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button onClick={() => setSelected([])} className="text-sm underline" style={{ color: 'var(--text-muted)' }}>Clear</button>
                <motion.button whileTap={{ scale: 0.97 }} onClick={handleCreateBundle} disabled={submitting || selected.length < 2} className="btn-primary disabled:opacity-50">
                  {submitting ? 'Adding…' : selected.length < 2 ? 'Pick 1 more' : 'Add bundle to bag'}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
};

export default BuildYourBundle;