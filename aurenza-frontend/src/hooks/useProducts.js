import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import productApi from '../api/product';
import useDebouncedValue from './useDebouncedValue';

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  eventTag: '',
  sort: 'newest',
  minPrice: '',
  maxPrice: '',
  page: 1,
  limit: 10,
};

export default function useProducts(initialFilters = {}) {
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0, limit: 10 });
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initialFilters });
  const [loading, setLoading] = useState(false);

  const debouncedSearch = useDebouncedValue(filters.search, 400);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.category) params.category = filters.category;
      if (filters.eventTag) params.eventTag = filters.eventTag;
      if (filters.sort) params.sort = filters.sort;
      if (filters.minPrice) params.minPrice = filters.minPrice;
      if (filters.maxPrice) params.maxPrice = filters.maxPrice;
      params.page = filters.page || 1;
      params.limit = filters.limit || 10;

      const data = await productApi.getProducts(params);
      const list = Array.isArray(data) ? data : (data.items || data.products || []);
      const total = Array.isArray(data) ? list.length : (data.total ?? list.length);
      const limit = filters.limit || 10;
      const pages = Array.isArray(data) ? Math.ceil(total / limit) || 1 : (data.pages || Math.ceil(total / limit) || 1);
      const currentPage = Array.isArray(data) ? (filters.page || 1) : (data.page || filters.page || 1);
      const startIndex = (currentPage - 1) * limit;
      setProducts(Array.isArray(data) ? list.slice(startIndex, startIndex + limit) : list);
      setMeta({ page: currentPage, pages, total, limit });
    } catch (err) {
      console.error('Failed to fetch products:', err);
      toast.error(err.response?.data?.message || 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    filters.category,
    filters.eventTag,
    filters.sort,
    filters.minPrice,
    filters.maxPrice,
    filters.page,
    filters.limit,
  ]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateFilters = useCallback((newFilters) => {
    setFilters((prev) => {
      const updated = { ...prev, ...newFilters };
      // Reset page to 1 if filter properties other than page itself change
      if (!('page' in newFilters)) {
        updated.page = 1;
      }
      return updated;
    });
  }, []);

  const createProduct = async (payload) => {
    try {
      const created = await productApi.createProduct(payload);
      toast.success('Product created successfully');
      await fetchProducts();
      return created;
    } catch (err) {
      console.error('Create product error:', err);
      throw err;
    }
  };

  const updateProduct = async (id, payload) => {
    try {
      const updated = await productApi.updateProduct(id, payload);
      toast.success('Product updated successfully');
      await fetchProducts();
      return updated;
    } catch (err) {
      console.error('Update product error:', err);
      throw err;
    }
  };

  const deleteProduct = async (id) => {
    try {
      await productApi.deleteProduct(id);
      toast.success('Product deleted successfully');
      await fetchProducts();
    } catch (err) {
      console.error('Delete product error:', err);
      toast.error(err.response?.data?.message || 'Failed to delete product');
      throw err;
    }
  };

  const bulkSetActive = async (ids, isActive) => {
    try {
      await Promise.all(ids.map((id) => productApi.updateProduct(id, { isActive })));
      toast.success(`Updated ${ids.length} products to ${isActive ? 'active' : 'inactive'}`);
      await fetchProducts();
    } catch (err) {
      console.error('Bulk update error:', err);
      toast.error('Failed to update selected products');
    }
  };

  return {
    products,
    meta,
    filters,
    loading,
    updateFilters,
    createProduct,
    updateProduct,
    deleteProduct,
    bulkSetActive,
    refetch: fetchProducts,
  };
}
