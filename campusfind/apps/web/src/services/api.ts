import axios from 'axios';

const PRODUCTION_API_URL = 'https://campusfind-api-one.vercel.app/api';

// Pemetaan domain frontend Preview ke backend Preview jika VITE_API_URL tidak diset atau masih menunjuk Production
const PREVIEW_API_BY_HOST: Record<string, string> = {
  'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app':
    'https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app/api',
};

export const resolveApiBaseUrl = (
  envApiUrl?: string,
  hostname?: string
): string => {
  if (hostname && PREVIEW_API_BY_HOST[hostname]) {
    if (!envApiUrl || envApiUrl === PRODUCTION_API_URL) {
      return PREVIEW_API_BY_HOST[hostname];
    }
  }
  return envApiUrl || PRODUCTION_API_URL;
};

// Gunakan VITE_API_URL dari environment variable dengan fallback backend sesuai environment
export const API_BASE_URL = resolveApiBaseUrl(
  import.meta.env.VITE_API_URL,
  typeof window !== 'undefined' ? window.location.hostname : undefined
);

// Base URL backend untuk aset / file uploads statis (tanpa suffix /api)
export const BACKEND_URL = API_BASE_URL.replace(/\/api\/?$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campusfind_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('campusfind_token');
      localStorage.removeItem('campusfind_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
