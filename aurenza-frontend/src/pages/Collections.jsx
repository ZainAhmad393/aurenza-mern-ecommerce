import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { Page, PageHeader, ProductGridSkeleton, EmptyState } from '../components/ui/Primitives';

const SORTS = [
  { key: 'new', label: 'Newest plates' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

const Collections = () => {
  const [products, setProducts] = useState(() => {
    const cached = getCachedSync('products:all');
    return cached ? normalizeApiList(cached) : [];
  });
  const [categories, setCategories] = useState(() => {
    const cached = getCachedSync('categories:active');
    return cached ? normalizeApiList(cached) : [];
  });
  const [loading, setLoading] = useState(() => !getCachedSync('products:all'));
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
    cachedFetch('categories:active', () => api.get('/categories').then((res) => res.data))
      .then((data) => setCategories(normalizeApiList(data)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = activeCategory ? `products:cat:${activeCategory}` : 'products:all';
    const cached = getCachedSync(cacheKey);
    if (cached) {
      setProducts(normalizeApiList(cached));
      setLoading(false);
    } else {
      setLoading(true);
    }
    const q = activeCategory ? `?category=${encodeURIComponent(activeCategory)}` : '';
    cachedFetch(cacheKey, () => api.get(`/products${q}`).then((res) => res.data))
      .then((data) => !cancelled && setProducts(normalizeApiList(data)))
      .catch(() => !cancelled && !cached && setProducts([]))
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

  const tabs = [{ _id: '', name: 'All plates' }, ...categories];

  return (
    <Page>
      <PageHeader
        eyebrow="Complete Atelier Archive"
        title="All workshop plates"
        text="Every piece from the current Lahore batch with alloy, gram weight, and size recorded on its specimen card."
      />

      <div className="collections-filter-bar">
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
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  updateParam('search', e.target.value.trim());
                }}
                placeholder="Filter by metal or name…"
                aria-label="Search plates"
                className="w-full py-2 px-3 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    updateParam('search', '');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs uppercase tracking-wider ink-muted"
                >
                  Clear
                </button>
              )}
            </label>

            <button
              type="button"
              onClick={() => updateParam('inStock', inStockOnly ? '' : '1')}
              aria-pressed={inStockOnly}
              aria-selected={inStockOnly}
              className="chip"
            >
              On bench only
            </button>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value === 'new' ? '' : e.target.value)}
              aria-label="Sort plates"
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
        <div className="flex items-center justify-between mb-6 text-sm ink-soft">
          <span aria-live="polite">
            {visible.length} {visible.length === 1 ? 'plate' : 'plates'}
          </span>
          {(activeCategory || query || inStockOnly || sort !== 'new') && (
            <button type="button" onClick={clearAll} className="underline hover:opacity-80">
              Reset ledger filters
            </button>
          )}
        </div>
      )}

      {loading ? (
        <ProductGridSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          title={query ? `No plates for “${query}”` : 'No matching plates'}
          text="Try clearing active filters to view all numbered workshop plates."
          onAction={clearAll}
          cta="Reset filters"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
          {visible.map((p, idx) => (
            <ProductCard key={p._id} product={p} index={idx} uniform />
          ))}
        </div>
      )}
    </Page>
  );
};

export default Collections;