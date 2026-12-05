const EVENT_TAG_OPTIONS = ['eid', 'mehndi', 'nikkah', 'wedding'];

export default function ProductFilters({ filters = {}, categories = [], onChange }) {
  const handleClearFilters = () => {
    onChange({
      search: '',
      category: '',
      eventTag: '',
      sort: 'newest',
      minPrice: '',
      maxPrice: '',
      page: 1,
    });
  };

  const hasActiveFilters = Boolean(
    filters.search || filters.category || filters.eventTag || (filters.sort && filters.sort !== 'newest')
  );

  return (
    <div className="paper-box p-4 mb-6 flex flex-wrap gap-3 items-center justify-between">
      <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
        <div className="relative flex-1 min-w-[200px]">
          <input
            type="text"
            value={filters.search || ''}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search products by name, SKU, tags…"
            aria-label="Search products"
            className="w-full px-3.5 py-2.5 text-sm pr-14"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ search: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] uppercase tracking-[0.12em] ink-muted"
            >
              Clear
            </button>
          )}
        </div>

        <select
          value={filters.category || ''}
          onChange={(e) => onChange({ category: e.target.value })}
          aria-label="Filter by category"
          className="px-3 py-2.5 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat._id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={filters.eventTag || ''}
          onChange={(e) => onChange({ eventTag: e.target.value })}
          aria-label="Filter by occasion"
          className="px-3 py-2.5 text-sm capitalize"
        >
          <option value="">All Occasions</option>
          {EVENT_TAG_OPTIONS.map((tag) => (
            <option key={tag} value={tag} className="capitalize">
              {tag}
            </option>
          ))}
        </select>

        <select
          value={filters.sort || 'newest'}
          onChange={(e) => onChange({ sort: e.target.value })}
          aria-label="Sort products"
          className="px-3 py-2.5 text-sm"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="price_asc">Sort: Price (Low to High)</option>
          <option value="price_desc">Sort: Price (High to Low)</option>
        </select>
      </div>

      {hasActiveFilters && (
        <button type="button" onClick={handleClearFilters} className="btn-outline">
          Reset Filters
        </button>
      )}
    </div>
  );
}
