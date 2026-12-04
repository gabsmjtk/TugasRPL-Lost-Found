import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, cleanup } from '@testing-library/react';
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

describe('Home Page Community Spotlight', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('fetches spotlight items from API, filters out non-public reports, rotates every 10s, and links to report details', async () => {
    vi.useFakeTimers();

    const apiReports = [
      {
        Id: 'rep-pending',
        Type: 'LOST',
        Status: 'PENDING',
        Title: 'Laporan Pending Rahasia',
        CategoryName: 'Elektronik',
        Location: 'Kantin',
        EventAt: '2026-12-01T10:00:00.000Z',
        CreatedAt: '2026-12-01T10:00:00.000Z',
        ImageUrl: null,
        ReporterName: 'Budi',
      },
      {
        Id: 'rep-rejected',
        Type: 'FOUND',
        Status: 'REJECTED',
        Title: 'Laporan Ditolak',
        CategoryName: 'Dompet',
        Location: 'Parkiran',
        EventAt: '2026-12-01T10:00:00.000Z',
        CreatedAt: '2026-12-01T10:00:00.000Z',
        ImageUrl: null,
        ReporterName: 'Siti',
      },
      {
        Id: 'rep-photo-1',
        Type: 'LOST',
        Status: 'OPEN',
        Title: 'Xiamoi 18 Pro Max',
        CategoryName: 'Elektronik',
        Location: 'Gedung A',
        EventAt: '2026-12-02T10:00:00.000Z',
        CreatedAt: '2026-12-02T10:00:00.000Z',
        ImageUrl: 'https://cdn.example.com/xiaomi.jpg',
        ReporterName: 'Andi',
      },
      {
        Id: 'rep-no-photo-2',
        Type: 'FOUND',
        Status: 'OPEN',
        Title: 'Menemukan Dompet Hitam',
        CategoryName: 'Dompet',
        Location: 'Depan Perpustakaan',
        EventAt: '2026-12-02T09:00:00.000Z',
        CreatedAt: '2026-12-02T09:00:00.000Z',
        ImageUrl: null,
        ReporterName: 'Siti',
      },
    ];

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.startsWith('/reports?')) {
        return Promise.resolve({ data: { Data: apiReports } });
      }
      if (url === '/reports/stats') {
        return Promise.resolve({
          data: { OpenLostReports: 2, OpenFoundReports: 2, CompletedHandovers: 1 },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const { unmount } = render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(api.get).toHaveBeenCalledWith('/reports?PageSize=20');

    const getSpotlight = () => screen.getByTestId('community-spotlight-card');
    expect(getSpotlight().getAttribute('href')).toBe('/reports/rep-photo-1');
    expect(getSpotlight().textContent).toContain('Xiamoi 18 Pro Max');
    expect(getSpotlight().querySelector('img[data-media-kind="photo"]')).toBeTruthy();

    // Non-public reports are never shown
    expect(screen.queryByText('Laporan Pending Rahasia')).toBeNull();
    expect(screen.queryByText('Laporan Ditolak')).toBeNull();

    // Advance 10 seconds -> rotates to Dompet without photo (uses wallet illustration + Ilustrasi label)
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(getSpotlight().getAttribute('href')).toBe('/reports/rep-no-photo-2');
    expect(getSpotlight().textContent).toContain('Menemukan Dompet Hitam');
    expect(getSpotlight().textContent).toContain('Ilustrasi');
    expect(
      getSpotlight().querySelector('img[data-illustration-key="wallet"]')
    ).toBeTruthy();

    // Advance another 10 seconds -> wraps back to first eligible item
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(getSpotlight().getAttribute('href')).toBe('/reports/rep-photo-1');

    // Unmount clears the interval timer cleanly
    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('shows empty state in Community Spotlight when API returns no eligible reports', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.startsWith('/reports?')) {
        return Promise.resolve({ data: { Data: [] } });
      }
      if (url === '/reports/stats') {
        return Promise.resolve({
          data: { OpenLostReports: 0, OpenFoundReports: 0, CompletedHandovers: 0 },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('community-spotlight-empty')).toBeTruthy();
    });
    expect(screen.getByText('Belum ada laporan terverifikasi')).toBeTruthy();
    expect(screen.queryByTestId('community-spotlight-card')).toBeNull();
  });
});
