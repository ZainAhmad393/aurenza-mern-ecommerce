import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiArrowRight, FiSearch, FiX } from 'react-icons/fi';
import api from '../api/axios';
import { getProductImageSrc } from '../utils/productImages';

const QUICK_TERMS = ['Earrings', 'Necklace', 'Bangles', 'Bridal Set', 'Pearl', 'Eid'];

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
        const raw = Array.isArray(data)
          ? data
          : data?.products || data?.data?.products || data?.data || [];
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="az-backdrop"
          />

          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="az-search-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Search Aurenza jewellery"
          >
            <div className="max-w-5xl mx-auto px-6 py-8">
              <form onSubmit={handleSubmit} className="flex items-center gap-3 pb-4" style={{ borderBottom: '1px solid var(--border-strong)' }}>
                <FiSearch size={20} style={{ color: 'var(--text-gold)' }} />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search earrings, pearl drops, bridal sets, bangles..."
                  className="flex-1 bg-transparent border-0 text-lg md:text-2xl font-display focus:ring-0"
                  style={{ border: 'none', boxShadow: 'none' }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="az-icon-button"
                  >
                    <FiX size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="az-icon-button"
                >
                  <FiX size={20} />
                </button>
              </form>

              {!query.trim() ? (
                <div className="pt-6">
                  <p className="label-caps mb-3">Popular searches</p>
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
                    <p className="label-caps">
                      {loading ? 'Searching…' : `${results.length} matching pieces`}
                    </p>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="az-text-link"
                    >
                      View all results <FiArrowRight size={13} />
                    </button>
                  </div>

                  {!loading && results.length === 0 ? (
                    <p className="py-6 text-sm" style={{ color: 'var(--text-muted)' }}>
                      No pieces matched “{query}”. Try searching by category or material.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                      {results.map((item) => (
                        <Link
                          key={item._id}
                          to={`/product/${item.slug}`}
                          onClick={onClose}
                          className="group block"
                        >
                          <div
                            className="aspect-[4/5] overflow-hidden mb-2"
                            style={{
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <img
                              src={getProductImageSrc(item)}
                              alt={item.name}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                          <p className="text-xs font-medium truncate">{item.name}</p>
                          <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-gold)' }}>
                            Rs. {Number(item.price || 0).toLocaleString('en-PK')}
                          </p>
                        </Link>
                      ))}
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