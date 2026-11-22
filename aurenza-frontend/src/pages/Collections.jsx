import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiSearch, FiX } from 'react-icons/fi';
import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { normalizeApiList } from '../utils/normalizeApiList';
import { Page, PageHeader, ProductGridSkeleton, EmptyState, EASE } from '../components/ui/Primitives';

const SORTS = [
  { key: 'new', label: 'Newest' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

const Collections = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('new');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || '';

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = activeCategory ? `?category=${activeCategory}` : '';
    api.get(`/products${q}`)
      .then((res) => !cancelled && setProducts(normalizeApiList(res.data)))
      .catch(() => !cancelled && setProducts([]))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [activeCategory]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    let list = term ? products.filter((p) => p.name.toLowerCase().includes(term)) : [...products];
    if (sort === 'low') list.sort((a, b) => a.price - b.price);
    if (sort === 'high') list.sort((a, b) => b.price - a.price);
    return list;
  }, [products, query, sort]);

  const tabs = [{ _id: '', name: 'All' }, ...categories];

  return (
    <Page>
      <PageHeader title="Curated jewellery" text="Every piece is finished by hand. Filter by category or search by name." />

      {/* Sticky filter bar */}
      <div className="sticky top-20 z-20 -mx-6 px-6 py-4 mb-10 backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--bg-primary) 82%, transparent)', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-1 px-1" role="tablist" aria-label="Categories">
            {tabs.map((c) => {
              const active = activeCategory === c._id;
              return (
                <button
                  key={c._id || 'all'}
                  role="tab"
                  aria-selected={active}
                  onClick={() => (c._id ? setSearchParams({ category: c._id }) : setSearchParams({}))}
                  className="relative px-5 py-2 text-sm whitespace-nowrap rounded-full transition-colors"
                  style={{ color: active ? 'var(--bg-primary)' : 'var(--text-secondary)' }}
                >
                  {active && (
                    <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full" style={{ background: 'var(--champagne-gold)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                  )}
                  <span className="relative">{c.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-3">
            <label className="relative flex-1 lg:w-64">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pieces"
                aria-label="Search pieces"
                className="w-full rounded-full py-2 pl-9 pr-9 text-sm bg-transparent outline-none focus-visible:ring-2"
                style={{ border: '1px solid var(--border-subtle)', color: 'inherit' }}
              />
              {query && (
                <button onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>
                  <FiX />
                </button>
              )}
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort products"
              className="rounded-full px-4 py-2 text-sm bg-transparent outline-none cursor-pointer"
              style={{ border: '1px solid var(--border-subtle)', color: 'inherit' }}
            >
              {SORTS.map((s) => <option key={s.key} value={s.key} style={{ background: 'var(--bg-secondary)' }}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!loading && (
        <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }} aria-live="polite">
          {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
        </p>
      )}

      {loading ? (
        <ProductGridSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          title={query ? `No results for “${query}”` : 'Nothing here yet'}
          text={query ? 'Try a different name, or clear the search.' : 'This category has no products yet. Try another category.'}
          to={query ? undefined : '/collections'}
          cta="See all jewellery"
        />
      ) : (
        <motion.div layout className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          <AnimatePresence mode="popLayout">
            {visible.map((p, i) => (
              <motion.div
                key={p._id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.5, ease: EASE, delay: Math.min(i, 8) * 0.04 }}
              >
                <ProductCard product={p} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </Page>
  );
};

export default Collections;