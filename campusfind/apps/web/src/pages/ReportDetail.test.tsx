import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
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

  it('shows "Saya Menemukan Barang Ini" only for logged-in non-owner on OPEN LOST report and submits finding form', async () => {
    const baseLostReport = {
      Id: 'rep-lost-1',
      Type: 'LOST',
      Status: 'OPEN',
      Title: 'Dompet Kulit Hitam',
      CategoryName: 'Dokumen',
      Location: 'Perpustakaan',
      EventAt: '2026-11-20T09:00:00.000Z',
      CreatedAt: '2026-11-20T09:30:00.000Z',
      UpdatedAt: '2026-11-20T09:30:00.000Z',
      Description: 'Hilang di ruang baca.',
      ReporterName: 'Budi S.',
      ReporterId: 'owner-1',
      Images: [],
      SimilarReports: [],
    };

    // 1. Owner does NOT see the button
    vi.mocked(useAuth).mockReturnValue({
      user: { Id: 'owner-1', Name: 'Budi', Role: 'STUDENT' } as any,
      token: 'tok',
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(api.get).mockResolvedValueOnce({ data: baseLostReport });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/reports/rep-lost-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('Dompet Kulit Hitam')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Saya Menemukan Barang Ini/i })).toBeNull();
    unmount();

    // 2. Non-owner logged-in user sees the button and can submit the 6-field form
    vi.mocked(useAuth).mockReturnValue({
      user: { Id: 'finder-1', Name: 'Sinta', Role: 'STUDENT' } as any,
      token: 'tok',
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(api.get).mockResolvedValueOnce({ data: baseLostReport });
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        Id: 'find-1',
        Message: 'Informasi penemuan berhasil dikirim!',
      },
    });

    render(
      <MemoryRouter initialEntries={['/reports/rep-lost-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const findBtn = await screen.findByRole('button', { name: /Saya Menemukan Barang Ini/i });
    fireEvent.click(findBtn);

    fireEvent.change(screen.getByLabelText(/Tanggal & Waktu Ditemukan/i), {
      target: { value: '2026-12-03T10:00' },
    });
    fireEvent.change(screen.getByLabelText(/Lokasi Barang Ditemukan/i), {
      target: { value: 'Ruang Baca Lt. 2' },
    });
    fireEvent.change(screen.getByLabelText(/Kondisi Barang/i), {
      target: { value: 'Baik dan utuh' },
    });
    fireEvent.change(screen.getByLabelText(/Deskripsi Tambahan/i), {
      target: { value: 'Ada gantungan kunci kecil berwarna merah' },
    });
    fireEvent.change(screen.getByLabelText(/Nomor Kontak Penemu/i), {
      target: { value: '081234567890' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Kirim Informasi Penemuan/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/reports/rep-lost-1/findings',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      expect(screen.getByText('Informasi penemuan berhasil dikirim!')).toBeTruthy();
    });
  });

  it('shows matching illustration with clear "Ilustrasi" label when report has no photos, and real photo when present', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      token: null,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });

    // 1. Report without photo -> shows flashdrive illustration + Ilustrasi badge
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        Id: 'rep-usb-1',
        Type: 'FOUND',
        Status: 'RETURNED',
        Title: 'Flasdisk SanDisk 32GB',
        CategoryName: 'Elektronik',
        Location: 'Lab Komputer A',
        EventAt: '2026-12-01T08:00:00.000Z',
        CreatedAt: '2026-12-01T09:00:00.000Z',
        UpdatedAt: '2026-12-01T09:00:00.000Z',
        Description: 'Ditemukan di lab komputer',
        ReporterName: 'Siti A.',
        ReporterId: 'user-2',
        Images: [],
        SimilarReports: [],
      },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/reports/rep-usb-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const illustration = await screen.findByRole('img', {
      name: /Ilustrasi Flashdisk — Flasdisk SanDisk 32GB/i,
    });
    expect(illustration.getAttribute('data-illustration-key')).toBe('flashdrive');
    expect(screen.getByText('Ilustrasi · Bukan foto asli')).toBeTruthy();
    unmount();

    // 2. Report with real photo -> shows real photo and NO Ilustrasi badge
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        Id: 'rep-phone-1',
        Type: 'LOST',
        Status: 'OPEN',
        Title: 'Iphone 18 Pro Max Burgundy',
        CategoryName: 'Elektronik',
        Location: 'Gedung Kuliah',
        EventAt: '2026-12-02T08:00:00.000Z',
        CreatedAt: '2026-12-02T09:00:00.000Z',
        UpdatedAt: '2026-12-02T09:00:00.000Z',
        Description: 'Warna burgundy',
        ReporterName: 'Budi S.',
        ReporterId: 'user-1',
        Images: [
          {
            Id: 'img-1',
            FileName: 'iphone.jpg',
            ImageUrl: 'https://cdn.example.com/iphone.jpg',
            MimeType: 'image/jpeg',
            SortOrder: 0,
          },
        ],
        SimilarReports: [],
      },
    });

    render(
      <MemoryRouter initialEntries={['/reports/rep-phone-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const realPhoto = await screen.findByRole('img', {
      name: 'Iphone 18 Pro Max Burgundy',
    });
    expect(realPhoto.getAttribute('src')).toBe('https://cdn.example.com/iphone.jpg');
    expect(realPhoto.getAttribute('data-media-kind')).toBe('photo');
    expect(screen.queryByText(/Ilustrasi/i)).toBeNull();
  });
});
