import axios from 'axios';

// Hero endpoints live at /api/hero (public) and /api/admin/hero/* (admin),
// proxied to the backend in dev and same-origin in production.
const heroApi = axios.create({ baseURL: '', withCredentials: true, timeout: 20000 });
heroApi.interceptors.response.use((response) => response, (error) => {
  if (error.code === 'ECONNABORTED') error.userMessage = 'The server took too long to respond. Please try again.';
  else if (!error.response) error.userMessage = 'Unable to reach Aurenza. Check your connection and try again.';
  else error.userMessage = error.response.data?.message || 'Something went wrong. Please try again.';
  return Promise.reject(error);
});

export const getHero = (config = {}) => heroApi.get('/api/hero', config);
export const getAdminHero = () => heroApi.get('/api/admin/hero');
export const updateHeroSettings = (payload) => heroApi.patch('/api/admin/hero/settings', payload);
export const setHeroOrder = (type, ids) => heroApi.put('/api/admin/hero/order', { type, ids });
export const toggleHeroItem = (type, id) => heroApi.patch(`/api/admin/${type === 'products' ? 'products' : type === 'categories' ? 'categories' : 'combos'}/${id}/hero`);

export default { getHero, getAdminHero, updateHeroSettings, setHeroOrder, toggleHeroItem };
  