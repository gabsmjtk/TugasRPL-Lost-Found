import { describe, it, expect } from 'vitest';
import { resolveApiBaseUrl } from './api';

describe('resolveApiBaseUrl', () => {
  it('uses Preview backend when running on Preview frontend host and VITE_API_URL is unset', () => {
    expect(
      resolveApiBaseUrl(undefined, 'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app')
    ).toBe('https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app/api');
  });

  it('uses Preview backend when running on Preview frontend host even if VITE_API_URL points to Production', () => {
    expect(
      resolveApiBaseUrl(
        'https://campusfind-api-one.vercel.app/api',
        'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app'
      )
    ).toBe('https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app/api');
  });

  it('respects explicit custom Preview VITE_API_URL on Preview frontend host', () => {
    expect(
      resolveApiBaseUrl(
        'https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app/api',
        'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app'
      )
    ).toBe('https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app/api');
  });

  it('uses Production backend on Production host or localhost fallback', () => {
    expect(resolveApiBaseUrl(undefined, 'tugas-rpl-lost-found.vercel.app')).toBe(
      'https://campusfind-api-one.vercel.app/api'
    );
    expect(resolveApiBaseUrl('http://localhost:3001/api', 'localhost')).toBe(
      'http://localhost:3001/api'
    );
  });
});
