import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { cachedFetch, invalidateApiCache } from '../utils/apiCache';

const AuthContext = createContext();
const GUEST_WISHLIST_KEY = 'az_guest_wishlist_ids';

const readGuestWishlist = () => {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

const writeGuestWishlist = (ids) => {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids));
  } catch {}
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [guestWishlist, setGuestWishlist] = useState(readGuestWishlist);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async ({ force = false } = {}) => {
    try {
      const data = await cachedFetch(
        'auth:session',
        () => api.get('/auth/session').then((res) => res.data),
        { ttlMs: 1500, force }
      );
      setUser(data?.authenticated ? data.user : null);
    } catch (_) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    localStorage.removeItem('aurenza_token');
    loadUser();
  }, [loadUser]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    invalidateApiCache('auth:');
    setUser(data);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    invalidateApiCache('auth:');
    setUser(data);
    return data;
  }, []);

  const bootstrapAdmin = useCallback(async (payload) => {
    const { data } = await api.post('/auth/admin-bootstrap', payload);
    invalidateApiCache('auth:');
    setUser(data);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      invalidateApiCache('auth:');
      setUser(null);
    }
  }, []);

  const wishlistIds = useMemo(
    () => (user ? (user.wishlistIds || []).map(String) : guestWishlist),
    [user, guestWishlist]
  );

  const isWished = useCallback(
    (productId) => wishlistIds.includes(String(productId)),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      const id = String(
        typeof productId === 'object' && productId !== null
          ? productId._id || productId.id || productId.slug
          : productId
      );
      if (!id) return false;

      if (!user) {
        const nextAdded = !guestWishlist.includes(id);
        const updated = nextAdded
          ? [...guestWishlist, id]
          : guestWishlist.filter((item) => item !== id);
        setGuestWishlist(updated);
        writeGuestWishlist(updated);
        toast.success(nextAdded ? 'Saved to wishlist' : 'Removed from wishlist');
        return true;
      }

      const prevIds = (user.wishlistIds || []).map(String);
      const nextAdded = !prevIds.includes(id);
      const optimistic = nextAdded
        ? [...prevIds, id]
        : prevIds.filter((item) => item !== id);

      setUser((prev) => (prev ? { ...prev, wishlistIds: optimistic } : prev));
      try {
        const { data } = await api.post('/wishlist', { productId: id });
        if (Array.isArray(data?.productIds)) {
          setUser((prev) =>
            prev ? { ...prev, wishlistIds: data.productIds.map(String) } : prev
          );
        }
        toast.success(nextAdded ? 'Saved to wishlist' : 'Removed from wishlist');
        return true;
      } catch {
        setUser((prev) => (prev ? { ...prev, wishlistIds: prevIds } : prev));
        toast.error('Could not update wishlist.');
        return false;
      }
    },
    [user, guestWishlist]
  );

  const isAdmin = user?.role === 'admin' || user?.role === 'staff';
  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      bootstrapAdmin,
      logout,
      refreshUser: loadUser,
      wishlistIds,
      isWished,
      toggleWishlist,
      isAdmin,
    }),
    [user, loading, login, register, bootstrapAdmin, logout, loadUser, wishlistIds, isWished, toggleWishlist, isAdmin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);