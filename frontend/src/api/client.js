import axios from 'axios';
const VITE_API_URL = import.meta.env.VITE_API_URL;

console.log('URL ==>> ', VITE_API_URL);

const API_URL = (VITE_API_URL || '').replace(/\/+$/, '');
const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.startsWith('/auth');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Turns an axios error into a readable message.
export function errMsg(err) {
  return err.response?.data?.message || err.message || 'Something went wrong';
}

export default api;
