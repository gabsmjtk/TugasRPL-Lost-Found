import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ReportDetail from './ReportDetail';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

vi.mock('../services/api', () => ({
  BACKEND_URL: '/api/proxy',
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('ReportDetail Image Rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      token: null,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Supabase signed ImageUrl from API on main image and thumbnails', async () => {
    const signedUrl1 =
      'https://project.supabase.co/storage/v1/object/sign/campusfind-report-images/reports/img-1.jpg?token=abc';
    const signedUrl2 =
      'https://project.supabase.co/storage/v1/object/sign/campusfind-report-images/reports/img-2.jpg?token=def';

    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        Id: 'rep-1',
        Type: 'LOST',
        Status: 'OPEN',
        Title: 'Iphone 18 Pro Max Burgundy',
        CategoryName: 'Elektronik',
        Location: 'Gedung C',
        EventAt: '2026-11-20T09:00:00.000Z',
        CreatedAt: '2026-11-20T09:30:00.000Z',
        UpdatedAt: '2026-11-20T09:30:00.000Z',
        Description: 'Hilang di ruang kelas.',
        ReporterName: 'Budi S.',
        ReporterId: 'usr-1',
        Images: [
          { Id: 'i1', FileName: 'img-1.jpg', ImageUrl: signedUrl1, MimeType: 'image/jpeg', SortOrder: 0 },
          { Id: 'i2', FileName: 'img-2.jpg', ImageUrl: signedUrl2, MimeType: 'image/jpeg', SortOrder: 1 },
        ],
        SimilarReports: [],
      },
    });

    const { container } = render(
      <MemoryRouter initialEntries={['/reports/rep-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Iphone 18 Pro Max Burgundy')).toBeTruthy();
    });

    const imgs = Array.from(container.querySelectorAll('img'));
    expect(imgs).toHaveLength(3); // 1 main + 2 thumbnails
    expect(imgs[0].getAttribute('src')).toBe(signedUrl1);
    expect(imgs[1].getAttribute('src')).toBe(signedUrl1);
    expect(imgs[2].getAttribute('src')).toBe(signedUrl2);
  });

  it('displays flash success message after saving EditReport changes and clears it from sessionStorage', async () => {
    sessionStorage.setItem(
      'campusfind_flash_success',
      'Perubahan laporan dan dokumentasi foto berhasil disimpan.'
    );

    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        Id: 'rep-1',
        Type: 'LOST',
        Status: 'OPEN',
        Title: 'Dompet Hitam',
        CategoryName: 'Dokumen',
        Location: 'Kantin',
        EventAt: '2026-11-20T09:00:00.000Z',
        CreatedAt: '2026-11-20T09:30:00.000Z',
        UpdatedAt: '2026-11-20T09:30:00.000Z',
        Description: 'Hilang di kantin.',
        ReporterName: 'Budi S.',
        ReporterId: 'usr-1',
        Images: [],
        SimilarReports: [],
      },
    });

    render(
      <MemoryRouter initialEntries={['/reports/rep-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText('Perubahan laporan dan dokumentasi foto berhasil disimpan.')
      ).toBeTruthy();
    });
    expect(sessionStorage.getItem('campusfind_flash_success')).toBeNull();
  });
});
