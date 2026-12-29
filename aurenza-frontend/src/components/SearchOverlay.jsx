import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import api from '../api/axios';
import { getPlateSpecimen } from '../utils/cataloguePlates';
import { getProductImageSrc } from '../utils/productImages';
import { normalizeApiList } from '../utils/normalizeApiList';
import { ATELIER_EASE, getStaggerDelay } from '../utils/motionPresets';

const QUICK_TERMS = ['Earrings', 'Necklace', 'Bangles', 'Rings', 'Pearl', 'Kundan'];

const SearchOverlay = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || !trimmed) {
      setResults([]);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/products', {
          params: { search: trimmed, limit: 6 },
          signal: controller.signal,
        });
        const raw = normalizeApiList(data);
        const lower = trimmed.toLowerCase();
        const filtered = raw
          .filter((p) =>
            `${p.name || ''} ${p.material || ''} ${p.category?.name || ''}`
              .toLowerCase()
              .includes(lower)
          )
          .slice(0, 6);
        setResults(filtered);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onClose();
    navigate(
      query.trim()
        ? `/collections?search=${encodeURIComponent(query.trim())}`
        : '/collections'
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="search-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: ATELIER_EASE }}
            onClick={onClose}
            className="az-backdrop"
            aria-hidden="true"
          />

          <motion.div
            key="search-panel"
            initial={{ opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.24, ease: ATELIER_EASE }}
            className="az-search-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Search jewellery"
          >
            <div className="az-container py-8">
              <form onSubmit={handleSubmit} className="az-search-form">
                <Search size={20} strokeWidth={1.5} className="ink-muted shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by piece name, pearl, gold, kundan..."
                  className="az-search-input"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="atelier-action-btn"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="atelier-action-btn"
                >
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Close</span>
                </button>
              </form>

              {!query.trim() ? (
                <div className="pt-6">
                  <p className="text-sm font-medium ink-muted mb-3">Popular searches</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_TERMS.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="chip"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium ink-muted">
                      {loading ? 'Searching...' : `${results.length} matching pieces`}
                    </p>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="catalogue-hero-link"
                    >
                      <span>View all results</span>
                      <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>

                  {!loading && results.length === 0 ? (
                    <p className="py-6 text-sm ink-muted">
                      No pieces matched “{query}”. Try searching by metal or category.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                      {results.map((item, idx) => {
                        const specimen = getPlateSpecimen(item, idx);
                        return (
                          <motion.div
                            key={item._id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.28,
                              delay: getStaggerDelay(idx, 0.04, 0.2),
                              ease: ATELIER_EASE,
                            }}
                          >
                            <Link
                              to={`/product/${item.slug}`}
                              onClick={onClose}
                              className="group block"
                            >
                              <div className="aspect-[4/5] overflow-hidden mb-2 rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                                <img
                                  src={getProductImageSrc(item)}
                                  alt={specimen.displayName}
                                  width="200"
                                  height="250"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <p className="text-sm font-medium truncate">{specimen.displayName}</p>
                              <p className="text-sm mt-0.5 text-[var(--color-primary-text)] font-semibold">
                                Rs. {Number(item.price || 0).toLocaleString('en-PK')}
                              </p>
                            </Link>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SearchOverlay;