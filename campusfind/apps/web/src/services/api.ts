import axios from 'axios';

export const PRODUCTION_API_URL = 'https://campusfind-api-one.vercel.app/api';
export const PREVIEW_PROXY_API_URL = '/api/proxy';

export const isPreviewHostname = (hostname?: string): boolean => {
  if (!hostname) return false;
  const normalized = hostname.trim().toLowerCase();
  if (normalized === 'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app') {
    return true;
  }
  return /^tugas-rpl-lost-found-[a-z0-9-]+-ariel-f746\.vercel\.app$/.test(normalized);
};

export const resolveApiBaseUrl = (
  envApiUrl?: string,
  hostname?: string
): string => {
  if (isPreviewHostname(hostname)) {
    return PREVIEW_PROXY_API_URL;
  }
  return envApiUrl || PRODUCTION_API_URL;
};

export const resolveBackendUrl = (apiBaseUrl: string): string => {
  const clean = apiBaseUrl.replace(/\/$/, '');
  if (clean === PREVIEW_PROXY_API_URL) {
    return PREVIEW_PROXY_API_URL;
  }
  return clean.replace(/\/api$/, '');
};

// Gunakan same-origin proxy pada Preview, dan VITE_API_URL/fallback Production pada environment lain
export const API_BASE_URL = resolveApiBaseUrl(
  import.meta.env.VITE_API_URL,
  typeof window !== 'undefined' ? window.location.hostname : undefined
);

// Base URL backend untuk aset / file uploads statis (tanpa suffix /api, atau /api/proxy pada Preview)
export const BACKEND_URL = resolveBackendUrl(API_BASE_URL);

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
