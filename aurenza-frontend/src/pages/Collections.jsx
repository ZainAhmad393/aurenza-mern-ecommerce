import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiSearch, FiX } from 'react-icons/fi';
import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { normalizeApiList } from '../utils/normalizeApiList';
import { Page, PageHeader, ProductGridSkeleton, EmptyState } from '../components/ui/Primitives';

const SORTS = [
  { key: 'new', label: 'Newest first' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

const Collections = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const searchRef = useRef(null);

  const activeCategory = searchParams.get('category') || '';
  const initialQuery = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'new';
  const inStockOnly = searchParams.get('inStock') === '1';
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    setQuery(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get('focus') === 'search') {
      searchRef.current?.focus();
    }
  }, [searchParams]);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(normalizeApiList(res.data))).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const q = activeCategory ? `?category=${encodeURIComponent(activeCategory)}` : '';
    api
      .get(`/products${q}`)
      .then((res) => !cancelled && setProducts(normalizeApiList(res.data)))
      .catch(() => !cancelled && setProducts([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [activeCategory]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('focus');
    setSearchParams(next, { replace: true });
  };

  const clearAll = () => {
    setQuery('');
    setSearchParams({});
  };

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    let list = [...products];
    if (term) {
      list = list.filter((p) =>
        `${p.name || ''} ${p.material || ''} ${p.category?.name || ''}`
          .toLowerCase()
          .includes(term)
      );
    }
    if (inStockOnly) {
      list = list.filter((p) => {
        if (p.variants?.some((v) => v.isActive)) {
          return p.variants.some((v) => v.isActive && v.stock > 0);
        }
        return typeof p.stock !== 'number' || p.stock > 0;
      });
    }
    if (sort === 'low') list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    if (sort === 'high') list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    return list;
  }, [products, query, sort, inStockOnly]);

  const tabs = [{ _id: '', name: 'All' }, ...categories];

  return (
    <Page>
      <PageHeader
        eyebrow="The Collection"
        title="Curated jewellery"
        text="Every piece is finished with attention to proportion and detail. Filter by category, stock, or search by name."
      />

      {/* Sticky filter bar properly offset below fixed header */}
      <div
        className="sticky z-20 -mx-6 px-6 py-4 mb-8 backdrop-blur-md"
        style={{
          top: 'var(--nav-h, 96px)',
          background: 'var(--surface-overlay)',
          borderTop: '1px solid var(--border-subtle)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Categories">
            {tabs.map((c) => {
              const active = activeCategory === c._id;
              return (
                <button
                  key={c._id || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateParam('category', c._id)}
                  className="chip whitespace-nowrap"
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[200px] lg:w-64">
              <FiSearch
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  updateParam('search', e.target.value.trim());
                }}
                placeholder="Search pieces…"
                aria-label="Search pieces"
                className="w-full py-2 pl-9 pr-9 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    updateParam('search', '');
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <FiX size={15} />
                </button>
              )}
            </label>

            <button
              type="button"
              onClick={() => updateParam('inStock', inStockOnly ? '' : '1')}
              aria-pressed={inStockOnly}
              className="chip"
              style={
                inStockOnly
                  ? {
                      background: 'var(--text-primary)',
                      color: 'var(--bg-primary)',
                      borderColor: 'var(--text-primary)',
                    }
                  : undefined
              }
            >
              In stock only
            </button>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value === 'new' ? '' : e.target.value)}
              aria-label="Sort products"
              className="px-3.5 py-2 text-sm cursor-pointer"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {!loading && (
        <div className="flex items-center justify-between mb-6 text-xs uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
          <span aria-live="polite">
            {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
          </span>
          {(activeCategory || query || inStockOnly || sort !== 'new') && (
            <button type="button" onClick={clearAll} className="underline hover:opacity-80">
              Reset filters
            </button>
          )}
        </div>
      )}

      {loading ? (
        <ProductGridSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          title={query ? `No results for “${query}”` : 'No matching pieces'}
          text="Try clearing your active filters or exploring the full collection."
          onAction={clearAll}
          cta="Reset all filters"
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-9">
          {visible.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </Page>
  );
};

export default Collections;