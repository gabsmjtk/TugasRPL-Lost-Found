import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyReports from './MyReports';
import api from '../services/api';

vi.mock('../services/api', () => ({
  BACKEND_URL: 'https://campusfind-api-one.vercel.app',
  default: {
    get: vi.fn(),
  },
}));

const mockReports = [
  {
    Id: 'rep-1',
    Type: 'LOST',
    Status: 'OPEN',
    Title: 'Laptop Asus ROG',
    CategoryName: 'Elektronik',
    Location: 'Gedung Fasilkom',
    EventAt: '2026-11-10T10:00:00.000Z',
    CreatedAt: '2026-11-10T10:30:00.000Z',
    ImageUrl: '/uploads/laptop.jpg',
  },
  {
    Id: 'rep-2',
    Type: 'FOUND',
    Status: 'RESOLVED',
    Title: 'Kunci Motor Honda',
    CategoryName: 'Kunci',
    Location: 'Parkiran Barat',
    EventAt: '2026-11-11T14:00:00.000Z',
    CreatedAt: '2026-11-11T14:15:00.000Z',
    ImageUrl: null,
  },
];

const renderMyReports = () =>
  render(
    <MemoryRouter>
      <MyReports />
    </MemoryRouter>
  );

describe('MyReports Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('loads and displays user reports list', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: mockReports });

    renderMyReports();

    await waitFor(() => {
      expect(screen.getByText('Laptop Asus ROG')).toBeTruthy();
      expect(screen.getByText('Kunci Motor Honda')).toBeTruthy();
    });

    expect(api.get).toHaveBeenCalledWith('/me/reports');
    expect(screen.getByText('Hilang')).toBeTruthy();
    expect(screen.getByText('Ditemukan')).toBeTruthy();
    expect(screen.getByText('Gedung Fasilkom')).toBeTruthy();
    expect(screen.getByText('Parkiran Barat')).toBeTruthy();

    // Only OPEN/PENDING report has Edit link
    const editLinks = screen.getAllByText('Edit');
    expect(editLinks).toHaveLength(1);
    expect(editLinks[0].getAttribute('href')).toBe('/reports/edit/rep-1');

    const detailLinks = screen.getAllByText('Lihat Detail →');
    expect(detailLinks).toHaveLength(2);
  });

  it('displays empty state when user has no reports', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: [] });

    renderMyReports();

    await waitFor(() => {
      expect(screen.getByText('Belum Ada Laporan')).toBeTruthy();
    });

    expect(
      screen.getByText('Anda belum pernah membuat laporan kehilangan atau temuan.')
    ).toBeTruthy();
    expect(screen.getByText('Buat Laporan Pertama')).toBeTruthy();
  });

  it('displays error message when API request fails', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Network error'));

    renderMyReports();

    await waitFor(() => {
      expect(screen.getByText('Gagal memuat daftar laporan')).toBeTruthy();
    });
  });
});
