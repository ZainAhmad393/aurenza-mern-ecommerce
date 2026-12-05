import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data);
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

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setUser(data);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setUser(data);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  };

  const wishlistIds = (user?.wishlistIds || []).map(String);

  const isWished = useCallback(
    (productId) => wishlistIds.includes(String(productId)),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      const id = String(productId);
      if (!user) {
        toast.error('Please log in to save pieces to your wishlist.');
        return false;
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
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser: loadUser,
        wishlistIds,
        isWished,
        toggleWishlist,
        isAdmin: user?.role === 'admin' || user?.role === 'staff',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);