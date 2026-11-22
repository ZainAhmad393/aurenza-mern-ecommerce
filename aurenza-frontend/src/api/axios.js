import axios from 'axios';
const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1', withCredentials: true, timeout: 20000 });
api.interceptors.response.use((response) => response, (error) => {
  if (error.code === 'ECONNABORTED') error.userMessage = 'The server took too long to respond. Please try again.';
  else if (!error.response) error.userMessage = 'Unable to reach Aurenza. Check your connection and try again.';
  else error.userMessage = error.response.data?.message || 'Something went wrong. Please try again.';
  return Promise.reject(error);
});
export default api;
