import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal, X } from 'lucide-react';
import api from '../api/axios';
import ProductCard from '../components/ProductCard';
import { normalizeApiList } from '../utils/normalizeApiList';
import { cachedFetch, getCachedSync } from '../utils/apiCache';
import { getProductCategoryKey } from '../utils/cataloguePlates';
import {
  GIFT_BUDGETS,
  GIFT_OCCASIONS,
  matchesBudgetFilter,
  matchesMetalFilter,
  matchesOccasionFilter,
} from '../utils/giftFinder';
import { ATELIER_EASE } from '../utils/motionPresets';
import { Page, PageHeader, ProductGridSkeleton, EmptyState } from '../components/ui/Primitives';

const SORTS = [
  { key: 'new', label: 'Newest pieces' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

const PAGE_SIZE = 12;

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
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const searchRef = useRef(null);

  const activeCategory = searchParams.get('category') || '';
  const activeOccasion = searchParams.get('occasion') || 'all';
  const activeBudget = searchParams.get('budget') || 'any';
  const activeMetal = searchParams.get('metal') || 'any';
  const sort = searchParams.get('sort') || 'new';
  const inStockOnly = searchParams.get('inStock') === '1';
  const [query, setQuery] = useState(() => searchParams.get('search') || '');

  // Draft filters inside mobile bottom sheet
  const [draftCategory, setDraftCategory] = useState(activeCategory);
  const [draftQuery, setDraftQuery] = useState(query);
  const [draftSort, setDraftSort] = useState(sort);
  const [draftInStock, setDraftInStock] = useState(inStockOnly);

  useEffect(() => {
    setQuery(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get('focus') === 'search') {
      searchRef.current?.focus();
    }
  }, [searchParams]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [activeCategory, activeOccasion, activeBudget, activeMetal, sort, inStockOnly, query]);

  useEffect(() => {
    if (!mobileSheetOpen) return undefined;
    setDraftCategory(activeCategory);
    setDraftQuery(query);
    setDraftSort(sort);
    setDraftInStock(inStockOnly);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileSheetOpen, activeCategory, query, sort, inStockOnly]);

  useEffect(() => {
    cachedFetch('categories:active', () => api.get('/categories').then((res) => res.data))
      .then((data) => setCategories(normalizeApiList(data)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedSync('products:all');
    if (cached) {
      setProducts(normalizeApiList(cached));
      setLoading(false);
    } else {
      setLoading(true);
    }
    cachedFetch('products:all', () => api.get('/products?limit=100').then((res) => res.data))
      .then((data) => !cancelled && setProducts(normalizeApiList(data)))
      .catch(() => !cancelled && !cached && setProducts([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('focus');
    setSearchParams(next, { replace: true });
  };

  const applyMobileFilters = () => {
    const next = new URLSearchParams(searchParams);
    if (draftCategory) next.set('category', draftCategory);
    else next.delete('category');
    if (draftQuery.trim()) next.set('search', draftQuery.trim());
    else next.delete('search');
    if (draftSort && draftSort !== 'new') next.set('sort', draftSort);
    else next.delete('sort');
    if (draftInStock) next.set('inStock', '1');
    else next.delete('inStock');
    next.delete('focus');
    setQuery(draftQuery.trim());
    setSearchParams(next, { replace: true });
    setMobileSheetOpen(false);
  };

  const clearAll = () => {
    setQuery('');
    setDraftCategory('');
    setDraftQuery('');
    setDraftSort('new');
    setDraftInStock(false);
    setSearchParams({});
  };

  const tabs = useMemo(() => {
    const apiTabs = categories.map((c) => ({
      id: c._id,
      slug: String(c.slug || '').toLowerCase(),
      name: c.name,
    }));
    return [{ id: '', slug: '', name: 'All pieces' }, ...apiTabs];
  }, [categories]);

  const isTabSelected = (tab) => {
    if (!activeCategory && !tab.id) return true;
    if (!activeCategory || !tab.id) return false;
    const norm = activeCategory.toLowerCase();
    return tab.id === activeCategory || tab.slug === norm || tab.name.toLowerCase() === norm;
  };

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    let list = [...products];

    if (activeCategory) {
      const normCat = activeCategory.toLowerCase();
      list = list.filter((p) => {
        const catId = typeof p.category === 'object' ? p.category?._id : p.category;
        const catSlug = typeof p.category === 'object' ? String(p.category?.slug || '').toLowerCase() : '';
        const catName = typeof p.category === 'object' ? String(p.category?.name || '').toLowerCase() : '';
        return (
          catId === activeCategory ||
          catSlug === normCat ||
          catName === normCat ||
          getProductCategoryKey(p) === normCat
        );
      });
    }

    if (activeOccasion !== 'all') {
      list = list.filter((p) => matchesOccasionFilter(p, activeOccasion));
    }

    if (activeBudget !== 'any') {
      list = list.filter((p) => matchesBudgetFilter(p, activeBudget));
    }

    if (activeMetal !== 'any') {
      list = list.filter((p) => matchesMetalFilter(p, activeMetal));
    }

    if (term) {
      list = list.filter((p) =>
        `${p.name || ''} ${p.material || ''} ${p.category?.name || ''} ${p.description || ''}`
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
  }, [products, activeCategory, activeOccasion, activeBudget, activeMetal, query, sort, inStockOnly]);

  const displayedProducts = useMemo(
    () => visible.slice(0, visibleLimit),
    [visible, visibleLimit]
  );

  const activeCategoryLabel = useMemo(() => {
    if (!activeCategory) return '';
    const match = tabs.find((t) => isTabSelected(t));
    if (match) return match.name;
    return activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1);
  }, [activeCategory, tabs]);

  const activeChips = useMemo(() => {
    const chips = [];
    if (activeCategory) {
      chips.push({ key: 'category', label: `Category: ${activeCategoryLabel}` });
    }
    if (activeOccasion !== 'all') {
      const occ = GIFT_OCCASIONS.find((o) => o.id === activeOccasion);
      chips.push({ key: 'occasion', label: `Occasion: ${occ?.label || activeOccasion}` });
    }
    if (activeBudget !== 'any') {
      const bud = GIFT_BUDGETS.find((b) => b.id === activeBudget);
      chips.push({ key: 'budget', label: `Budget: ${bud?.label || activeBudget}` });
    }
    if (query.trim()) {
      chips.push({ key: 'search', label: `Search: “${query.trim()}”` });
    }
    if (inStockOnly) {
      chips.push({ key: 'inStock', label: 'In stock only' });
    }
    if (sort !== 'new') {
      const s = SORTS.find((item) => item.key === sort);
      chips.push({ key: 'sort', label: s?.label || sort });
    }
    return chips;
  }, [activeCategory, activeCategoryLabel, activeOccasion, activeBudget, query, inStockOnly, sort]);

  return (
    <Page>
      <PageHeader
        eyebrow="Atelier Collection"
        title="All Jewellery"
        text="Handcrafted brass plated in 18k and 22k gold with freshwater pearls and uncut polki, priced in PKR."
      />

      {/* Desktop 1-row filter bar (>=768px) */}
      <div className="hidden md:block collections-filter-bar">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Categories">
            {tabs.map((c) => (
              <button
                key={c.id || 'all'}
                type="button"
                role="tab"
                aria-selected={isTabSelected(c)}
                onClick={() => updateParam('category', c.slug || c.id)}
                className="chip"
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[200px] lg:w-60">
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  updateParam('search', e.target.value.trim());
                }}
                placeholder="Search pieces or metal..."
                aria-label="Search pieces"
                className="w-full py-2.5 px-4 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    updateParam('search', '');
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium ink-muted"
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
              In stock
            </button>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value === 'new' ? '' : e.target.value)}
              aria-label="Sort pieces"
              className="px-4 py-2.5 text-sm cursor-pointer"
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

      {/* Mobile sticky Filter & Sort trigger (<768px) */}
      <div className="md:hidden collections-mobile-filter-bar flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="btn-secondary flex-1 justify-center shadow-[var(--shadow-elevated)]"
        >
          <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>Filter &amp; Sort</span>
          {activeChips.length > 0 && (
            <span className="az-badge az-badge--primary text-xs px-2 py-0.5">
              {activeChips.length}
            </span>
          )}
        </button>

        <select
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value === 'new' ? '' : e.target.value)}
          aria-label="Sort pieces"
          className="px-3.5 py-2.5 text-sm bg-[var(--color-surface)] min-h-[48px]"
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Result count + active removable filter chips */}
      {!loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium ink-soft mr-2" aria-live="polite">
              {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  if (chip.key === 'search') setQuery('');
                  updateParam(chip.key, '');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm bg-[var(--color-surface-subtle)] border border-[var(--color-border-strong)] text-[var(--color-ink)] hover:border-[var(--color-primary)] cursor-pointer"
                aria-label={`Remove ${chip.label}`}
              >
                <span>{chip.label}</span>
                <X size={13} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ))}
          </div>

          {activeChips.length > 0 && (
            <button type="button" onClick={clearAll} className="btn-text text-sm">
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Grid & Pagination */}
      {loading ? (
        <ProductGridSkeleton cols="az-product-grid" />
      ) : visible.length === 0 ? (
        <EmptyState
          title={query ? `No pieces for “${query}”` : 'No matching pieces'}
          text="Try clearing one or more filters to view our current Lahore collection."
          onAction={clearAll}
          cta="Reset filters"
        />
      ) : (
        <>
          <div className="az-product-grid">
            {displayedProducts.map((p, idx) => (
              <ProductCard key={p._id} product={p} index={idx} />
            ))}
          </div>

          {visible.length > visibleLimit && (
            <div className="mt-10 text-center space-y-3">
              <p className="text-sm ink-muted">
                Showing {displayedProducts.length} of {visible.length} pieces
              </p>
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                className="btn-secondary"
              >
                Load more pieces
              </button>
            </div>
          )}
        </>
      )}

      {/* Mobile Filter & Sort Bottom Sheet */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <>
            <motion.div
              key="filter-sheet-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: ATELIER_EASE }}
              className="az-backdrop"
              onClick={() => setMobileSheetOpen(false)}
              aria-hidden="true"
            />

            <motion.div
              key="filter-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.28, ease: ATELIER_EASE }}
              className="collections-bottom-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Filter and sort jewellery"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b hairline-rule">
                <h2 className="font-display text-2xl">Filter &amp; Sort</h2>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close filter sheet"
                  className="atelier-icon-btn"
                >
                  <X size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
                <div>
                  <label htmlFor="mobile-filter-search" className="block text-sm font-medium ink-muted mb-2">
                    Search
                  </label>
                  <input
                    id="mobile-filter-search"
                    value={draftQuery}
                    onChange={(e) => setDraftQuery(e.target.value)}
                    placeholder="Search piece name or metal..."
                    className="w-full px-4 py-3 text-sm"
                  />
                </div>

                <div>
                  <p className="text-sm font-medium ink-muted mb-2.5">Category</p>
                  <div className="flex flex-wrap gap-2">
                    {tabs.map((c) => {
                      const active =
                        (!draftCategory && !c.id) ||
                        draftCategory === c.id ||
                        (c.slug && draftCategory.toLowerCase() === c.slug);
                      return (
                        <button
                          key={c.id || 'all'}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraftCategory(c.slug || c.id)}
                          className={`chip ${active ? 'is-selected' : ''}`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium ink-muted mb-2.5">Availability</p>
                  <button
                    type="button"
                    aria-pressed={draftInStock}
                    onClick={() => setDraftInStock((v) => !v)}
                    className={`chip ${draftInStock ? 'is-selected' : ''}`}
                  >
                    In stock only
                  </button>
                </div>

                <div>
                  <label htmlFor="mobile-filter-sort" className="block text-sm font-medium ink-muted mb-2">
                    Sort by
                  </label>
                  <select
                    id="mobile-filter-sort"
                    value={draftSort}
                    onChange={(e) => setDraftSort(e.target.value)}
                    className="w-full px-4 py-3 text-sm"
                  >
                    {SORTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="px-5 py-4 border-t hairline-rule flex items-center gap-3 bg-[var(--color-bg)]">
                <button
                  type="button"
                  onClick={() => {
                    clearAll();
                    setMobileSheetOpen(false);
                  }}
                  className="btn-secondary"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={applyMobileFilters}
                  className="btn-primary flex-1"
                >
                  Apply filters
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Page>
  );
};

export default Collections;