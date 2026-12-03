import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import api from '../services/api';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    token: null,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../services/api', () => ({
  BACKEND_URL: 'https://campusfind-api.example',
  default: {
    get: vi.fn(),
  },
}));

describe('Home Page Statistics Cards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.startsWith('/reports?')) {
        return Promise.resolve({ data: { Data: [] } });
      }
      if (url === '/reports/stats') {
        return Promise.resolve({
          data: {
            OpenLostReports: 12,
            OpenFoundReports: 7,
            CompletedHandovers: 24,
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders all 3 homepage stat cards as full-card clickable links with exact filter targets and live counts', async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('12')).toBeTruthy();
      expect(screen.getByText('7')).toBeTruthy();
      expect(screen.getByText('24')).toBeTruthy();
    });

    const lostLink = screen.getByRole('link', { name: /Laporan Hilang Aktif/i });
    const foundLink = screen.getByRole('link', { name: /Barang Ditemukan/i });
    const returnedLink = screen.getByRole('link', { name: /Barang Kembali ke Pemilik/i });

    expect(lostLink.getAttribute('href')).toBe('/reports?Type=LOST&Status=OPEN');
    expect(foundLink.getAttribute('href')).toBe('/reports?Type=FOUND&Status=OPEN');
    expect(returnedLink.getAttribute('href')).toBe('/reports?Status=RETURNED');
  });
});
