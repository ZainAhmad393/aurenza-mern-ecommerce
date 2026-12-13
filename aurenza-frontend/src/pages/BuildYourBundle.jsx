import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { Page, PageHeader, AnimatedPrice, ProductGridSkeleton, EASE } from '../components/ui/Primitives';

const TIERS = [
  { count: 2, off: 5, posClass: 'bundle-tier-mark--2' },
  { count: 3, off: 10, posClass: 'bundle-tier-mark--3' },
  { count: 5, off: 15, posClass: 'bundle-tier-mark--5' },
];

const BuildYourBundle = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/products')
      .then((res) => setProducts(normalizeApiList(res.data)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const selectedIds = useMemo(() => new Set(selected.map((p) => p._id)), [selected]);

  const toggle = (product) =>
    setSelected((prev) =>
      prev.some((p) => p._id === product._id)
        ? prev.filter((p) => p._id !== product._id)
        : [...prev, product]
    );

  const originalTotal = selected.reduce((sum, p) => sum + Number(p.price || 0), 0);
  const discount = [...TIERS].reverse().find((t) => selected.length >= t.count)?.off || 0;
  const finalTotal = Math.round(originalTotal * (1 - discount / 100));
  const saved = originalTotal - finalTotal;
  const nextTier = TIERS.find((t) => selected.length < t.count);

  const handleCreateBundle = async () => {
    if (selected.length < 2) return toast.error('Pick at least 2 pieces to build a bundle.');
    setSubmitting(true);
    try {
      if (user) {
        try {
          await api.post('/bundles', {
            items: selected.map((p) => ({ productId: p._id, quantity: 1 })),
          });
          toast.success('Bundle added. Taking you to your bag…');
          navigate('/cart');
          return;
        } catch {
          // Fall through to cart addition
        }
      }

      for (const product of selected) {
        const activeVariant = (product.variants || []).find((v) => v.isActive !== false && v.stock > 0);
        await addToCart(product, 1, activeVariant?.sku, { openBag: false, silent: true });
      }
      toast.success(
        `${selected.length}-piece bundle (${discount}% tier unlocked) added to your bag.`
      );
      navigate('/cart');
    } catch {
      toast.error('We could not add all selected pieces. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page className="pb-48">
      <PageHeader
        title="Assemble your own suite"
        text="Select 2 or more pieces to unlock up to 15% suite pricing automatically."
      />

      {/* Tier progress */}
      <div className="bundle-tier-wrap">
        <div className="bundle-tier-track">
          <progress
            className="catalogue-progress"
            value={Math.min(selected.length, 5)}
            max={5}
            aria-label="Suite tier progress"
          />
          {TIERS.map((t) => {
            const reached = selected.length >= t.count;
            return (
              <div key={t.count} className={`bundle-tier-mark ${t.posClass}`}>
                <span className="bundle-tier-dot" data-reached={reached}>
                  {reached ? <Check size={12} strokeWidth={2} /> : t.count}
                </span>
                <span className={`mt-2 text-xs whitespace-nowrap ${reached ? 'ink-brass font-medium' : 'ink-muted'}`}>
                  {t.off}% off
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-center text-sm mt-12 ink-soft" aria-live="polite">
          {nextTier
            ? `Select ${nextTier.count - selected.length} more ${nextTier.count - selected.length === 1 ? 'piece' : 'pieces'} to unlock ${nextTier.off}% off`
            : 'Top suite tier reached — 15% off applied'}
        </p>
      </div>

      {loading ? (
        <ProductGridSkeleton cols="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((p, i) => {
            const isSelected = selectedIds.has(p._id);
            return (
              <motion.button
                type="button"
                key={p._id}
                onClick={() => toggle(p)}
                aria-pressed={isSelected}
                data-selected={isSelected}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, ease: EASE, delay: (i % 4) * 0.04 }}
                whileTap={{ scale: 0.985 }}
                className="group bundle-card"
              >
                <div className="bundle-card-frame">
                  <img
                    src={getProductImageSrc(p)}
                    alt={p.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <AnimatePresence>
                    {isSelected && (
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="bundle-badge-check"
                      >
                        <Check size={14} strokeWidth={2} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="pt-3 px-1 pb-1">
                  <p className="font-display text-lg truncate">{p.name}</p>
                  <p className="text-sm font-medium mt-0.5 ink-brass">
                    Rs. {Number(p.price || 0).toLocaleString('en-PK')}
                  </p>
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
            transition={{ duration: 0.3, ease: EASE }}
            className="bundle-dock"
          >
            <div className="flex items-center gap-5 flex-wrap justify-between">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex gap-1.5">
                  {selected.slice(0, 5).map((p) => (
                    <button
                      type="button"
                      key={p._id}
                      onClick={() => toggle(p)}
                      aria-label={`Remove ${p.name}`}
                      className="bundle-thumb cursor-pointer"
                    >
                      <img src={getProductImageSrc(p)} alt="" className="w-full h-full object-cover" />
                      <span className="bundle-thumb-remove"><X size={12} strokeWidth={2} /></span>
                    </button>
                  ))}
                  {selected.length > 5 && (
                    <span className="bundle-thumb flex items-center justify-center text-xs ink-soft">
                      +{selected.length - 5}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm ink-soft">
                    {selected.length} {selected.length === 1 ? 'piece' : 'pieces'}
                    {discount > 0 && ` · ${discount}% off`}
                  </p>
                  <p className="text-lg flex items-baseline gap-2">
                    <span className="ink-brass font-medium">
                      <AnimatedPrice value={finalTotal} />
                    </span>
                    {discount > 0 && (
                      <span className="line-through text-sm ink-muted">
                        Rs. {originalTotal.toLocaleString('en-PK')}
                      </span>
                    )}
                  </p>
                  {saved > 0 && (
                    <p className="text-xs ink-green font-medium">
                      You save Rs. {saved.toLocaleString('en-PK')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="text-xs font-medium underline ink-muted bg-transparent border-0 cursor-pointer"
                >
                  Clear
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={handleCreateBundle}
                  disabled={submitting || selected.length < 2}
                  className="btn-primary"
                >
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