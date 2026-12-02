import { describe, it, expect, beforeEach } from 'vitest';
import api, {
  PREVIEW_PROXY_API_URL,
  PRODUCTION_API_URL,
  resolveApiBaseUrl,
  resolveBackendUrl,
} from './api';

describe('API URL Resolution & Axios Auth Interceptor', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('uses same-origin /api/proxy on Preview branch host when VITE_API_URL is unset', () => {
    expect(
      resolveApiBaseUrl(undefined, 'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app')
    ).toBe(PREVIEW_PROXY_API_URL);
  });

  it('uses same-origin /api/proxy on Preview host even if VITE_API_URL points to Production', () => {
    expect(
      resolveApiBaseUrl(
        PRODUCTION_API_URL,
        'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app'
      )
    ).toBe(PREVIEW_PROXY_API_URL);
    expect(
      resolveApiBaseUrl(
        PRODUCTION_API_URL,
        'tugas-rpl-lost-found-ajnmahoyl-ariel-f746.vercel.app'
      )
    ).toBe(PREVIEW_PROXY_API_URL);
  });

  it('keeps Production backend URL on Production host', () => {
    expect(resolveApiBaseUrl(undefined, 'tugas-rpl-lost-found.vercel.app')).toBe(
      PRODUCTION_API_URL
    );
    expect(resolveApiBaseUrl(PRODUCTION_API_URL, 'tugas-rpl-lost-found.vercel.app')).toBe(
      PRODUCTION_API_URL
    );
  });

  it('keeps local development URL on localhost', () => {
    expect(resolveApiBaseUrl('http://localhost:3001/api', 'localhost')).toBe(
      'http://localhost:3001/api'
    );
  });

  it('resolves BACKEND_URL properly for both Preview proxy and Production', () => {
    expect(resolveBackendUrl('/api/proxy')).toBe('/api/proxy');
    expect(resolveBackendUrl(PRODUCTION_API_URL)).toBe('https://campusfind-api-one.vercel.app');
    expect(resolveBackendUrl('http://localhost:3001/api')).toBe('http://localhost:3001');
  });

  it('attaches Bearer token from localStorage via Axios request interceptor', () => {
    localStorage.setItem('campusfind_token', 'test-jwt-token');
    const handlers = (api.interceptors.request as any).handlers;
    const fulfilled = handlers[0].fulfilled;
    const config = fulfilled({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer test-jwt-token');
  });
});
