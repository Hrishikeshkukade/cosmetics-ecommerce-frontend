import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8083/api';

// WebSocket (SockJS) endpoint: explicit, or derived from the API URL (".../api" -> ".../ws").
export const WS_URL =
  import.meta.env.VITE_WS_URL || API_BASE_URL.replace(/\/api\/?$/, '') + '/ws';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auth endpoints answer 401 for wrong credentials: that is a form error, not an expired session.
const isAuthRequest = (config) => /\/auth\/(login|register)$/.test(config?.url || '');

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !isAuthRequest(error.config)) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/** Human-readable message from the backend's ApiError contract. */
export const errorMessage = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.message || error?.response?.data?.error || fallback;

export default api;
