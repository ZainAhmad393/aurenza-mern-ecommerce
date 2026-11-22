import { FiSearch, FiFilter, FiX } from 'react-icons/fi';

const EVENT_TAG_OPTIONS = ['eid', 'mehndi', 'nikkah', 'wedding'];

export default function ProductFilters({ filters = {}, categories = [], onChange }) {
  const handleSearchChange = (e) => {
    onChange({ search: e.target.value });
  };

  const handleCategoryChange = (e) => {
    onChange({ category: e.target.value });
  };

  const handleEventTagChange = (e) => {
    onChange({ eventTag: e.target.value });
  };

  const handleSortChange = (e) => {
    onChange({ sort: e.target.value });
  };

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
    <div className="card-surface rounded-xl p-4 mb-6 border border-gray-800 flex flex-wrap gap-4 items-center justify-between">
      <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px]">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            value={filters.search || ''}
            onChange={handleSearchChange}
            placeholder="Search products by name, SKU, tags..."
            className="w-full bg-gray-900 border border-gray-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-yellow-500"
          />
          {filters.search && (
            <button
              onClick={() => onChange({ search: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
            >
              <FiX size={14} />
            </button>
          )}
        </div>

        {/* Category Filter */}
        <select
          value={filters.category || ''}
          onChange={handleCategoryChange}
          className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-500"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat._id}>
              {cat.name}
            </option>
          ))}
        </select>

        {/* Event Tag Filter */}
        <select
          value={filters.eventTag || ''}
          onChange={handleEventTagChange}
          className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-500 capitalize"
        >
          <option value="">All Occasions</option>
          {EVENT_TAG_OPTIONS.map((tag) => (
            <option key={tag} value={tag} className="capitalize">
              {tag}
            </option>
          ))}
        </select>

        {/* Sort Filter */}
        <select
          value={filters.sort || 'newest'}
          onChange={handleSortChange}
          className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-500"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="price_asc">Sort: Price (Low to High)</option>
          <option value="price_desc">Sort: Price (High to Low)</option>
        </select>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={handleClearFilters}
          className="btn-outline text-xs px-3 py-2 flex items-center gap-1.5 text-gray-400 hover:text-white"
        >
          <FiFilter size={14} />
          <span>Reset Filters</span>
        </button>
      )}
    </div>
  );
}
