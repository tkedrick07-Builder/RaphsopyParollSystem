import axios from 'axios';
import { notify } from '../ui/toast';

const API_BASE = process.env.REACT_APP_API_URL || '/api';
const LOG_TIMING = (process.env.REACT_APP_LOG_API_TIMING || 'false') === 'true';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: false,
});

let isRefreshing = false;
let pendingQueue = [];

function setAuthHeader(config) {
  // DEV MODE: Skip authentication headers
  const DEV_MODE = true; // Set to false to re-enable auth
  
  if (DEV_MODE) {
    // Use mock headers for development
    config.headers['X-Tenant-ID'] = 'tenant-acme';
    config.headers.Authorization = 'Bearer mock-token';
    return config;
  }
  
  // Original auth logic (disabled in dev mode)
  const token = localStorage.getItem('accessToken');
  const tenantId = localStorage.getItem('tenantId');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (tenantId) config.headers['X-Tenant-ID'] = tenantId;
  return config;
}

api.interceptors.request.use((config) => {
  if (LOG_TIMING) {
    try { config.metadata = { start: Date.now() }; } catch(_) {}
  }
  return setAuthHeader(config);
});

api.interceptors.response.use(
  (res) => {
    if (LOG_TIMING) {
      try {
        const start = res?.config?.metadata?.start;
        if (start) {
          const dur = Date.now() - start;
          const m = (res.config.method || 'GET').toUpperCase();
          const url = res.config.url;
          // eslint-disable-next-line no-console
          console.debug(`[API] ${m} ${url} ${res.status} ${dur}ms`);
        }
      } catch (_) {}
    }
    return res;
  },
  async (error) => {
    const original = error.config;
    const status = error?.response?.status;

    // DEV MODE: Skip 401 handling
    const DEV_MODE = true;
    if (DEV_MODE && status === 401) {
      console.warn('[DEV MODE] 401 error ignored:', error.message);
      // Return a mock successful response for dev mode
      return Promise.resolve({ data: { message: 'Dev mode: Auth bypassed' } });
    }
    
    if (status === 401 && !original._retry) {
      original._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        // No refresh token, force logout
        localStorage.removeItem('accessToken');
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        })
          .then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return api(original);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;
      try {
        const resp = await api.post('/auth/refresh', { refreshToken });
        const newAccess = resp?.data?.data?.accessToken;
        if (newAccess) {
          localStorage.setItem('accessToken', newAccess);
          pendingQueue.forEach(({ resolve }) => resolve(newAccess));
          pendingQueue = [];
          isRefreshing = false;
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        }
      } catch (e) {
        pendingQueue.forEach(({ reject }) => reject(e));
        pendingQueue = [];
        isRefreshing = false;
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
    }

    if (LOG_TIMING) {
      try {
        const start = error?.config?.metadata?.start;
        if (start) {
          const dur = Date.now() - start;
          const m = (error?.config?.method || 'GET').toUpperCase();
          const url = error?.config?.url;
          const code = error?.response?.status || 'ERR';
          // eslint-disable-next-line no-console
          console.debug(`[API] ${m} ${url} ${code} ${dur}ms`);
        }
      } catch (_) {}
    }

    // Global error toast: show for 4xx/5xx unless suppressed
    try {
      const silent = error?.config?.silent === true;
      const code = error?.response?.status;
      const message = error?.response?.data?.message || error.message || 'Request failed';
      if (!silent && code && code >= 400) {
        // Avoid toasting 401 here since it's handled above or by UI
        if (code !== 401) notify.error(message);
      } else if (!silent && !code) {
        // Network error, no response
        notify.error('Network error. Check your connection.');
      }
    } catch (_) { /* ignore toast errors */ }

    return Promise.reject(error);
  }
);

export default api;

