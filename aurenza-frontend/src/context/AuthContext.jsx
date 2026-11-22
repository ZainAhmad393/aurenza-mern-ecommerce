import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
const AuthContext = createContext();
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); const [loading, setLoading] = useState(true);
  const loadUser = useCallback(async () => { try { const { data } = await api.get('/auth/me'); setUser(data); } catch (_) { setUser(null); } finally { setLoading(false); } }, []);
  useEffect(() => { localStorage.removeItem('aurenza_token'); loadUser(); }, [loadUser]);
  const login = async (email, password) => { const { data } = await api.post('/auth/login', { email, password }); setUser(data); return data; };
  const register = async (payload) => { const { data } = await api.post('/auth/register', payload); setUser(data); return data; };
  const logout = async () => { try { await api.post('/auth/logout'); } finally { setUser(null); } };
  return <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser: loadUser, isAdmin: user?.role === 'admin' || user?.role === 'staff' }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => useContext(AuthContext);
