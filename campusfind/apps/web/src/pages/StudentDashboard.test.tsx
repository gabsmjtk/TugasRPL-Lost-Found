import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StudentDashboard from './StudentDashboard';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

vi.mock('../services/api', () => ({
  BACKEND_URL: 'https://campusfind-api-one.vercel.app',
  default: { get: vi.fn() },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const dashboardData = {
  MyReports: [
    {
      Id: 'report-1',
      Type: 'LOST',
      Status: 'OPEN',
      Title: 'Laptop ASUS Zenbook',
      CategoryName: 'Elektronik',
      Location: 'Perpustakaan',
      UpdatedAt: '2026-12-01T09:00:00.000Z',
      CreatedAt: '2026-11-30T09:00:00.000Z',
    },
  ],
  MyClaims: [
    {
      Id: 'claim-1',
      ReportTitle: 'Dompet hitam',
      Status: 'PENDING',
      DecisionNote: 'Sedang diperiksa admin',
      CreatedAt: '2026-12-01T10:00:00.000Z',
      UpdatedAt: '2026-12-01T10:00:00.000Z',
    },
  ],
  Summary: {
    MyReportsCount: 3,
    ActiveClaimsCount: 1,
    ReturnedItemsCount: 2,
  },
};

const renderDashboard = () => render(
  <MemoryRouter>
    <StudentDashboard />
  </MemoryRouter>
);

describe('StudentDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { Name: 'Gabriel Benny', Role: 'STUDENT' } as any,
      token: 'test-token',
      login: vi.fn(),
      logout: vi.fn(),
      isLoading: false,
    });
  });

  afterEach(() => cleanup());

  it('loads the student summary, reports, and claims', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: dashboardData });

    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'Halo, Gabriel.' })).toBeTruthy();
    expect(await screen.findByText('Laptop ASUS Zenbook')).toBeTruthy();
    expect(screen.getByText('Dompet hitam')).toBeTruthy();
    expect(screen.getByText('Sedang diperiksa admin')).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith('/me/dashboard');
    expect(screen.getByText('Barang berhasil dikembalikan')).toBeTruthy();
  });

  it('shows useful empty states when there are no reports or claims', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        MyReports: [],
        MyClaims: [],
        Summary: { MyReportsCount: 0, ActiveClaimsCount: 0, ReturnedItemsCount: 0 },
      },
    });

    renderDashboard();

    expect(await screen.findByText('Belum ada laporan')).toBeTruthy();
    expect(screen.getByText('Belum ada klaim')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Cari barang temuan/ }).getAttribute('href')).toBe('/reports?Type=FOUND');
  });

  it('allows the student to retry after a dashboard request fails', async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({ data: dashboardData });

    renderDashboard();

    expect(await screen.findByText('Terjadi kendala')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Coba lagi/ }));

    expect(await screen.findByText('Laptop ASUS Zenbook')).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows the Student onboarding guide button, opens only on click, shows all 5 steps, and closes via X, Tutup, Escape, and backdrop', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: dashboardData });

    renderDashboard();

    const guideBtn = await screen.findByRole('button', { name: /Cara Penggunaan CampusFind/i });
    // Must not auto-open
    expect(screen.queryByRole('dialog')).toBeNull();

    // Open popup
    fireEvent.click(guideBtn);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Cara Menggunakan CampusFind/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Buat Laporan' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tunggu Verifikasi Admin' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cari Barang' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ajukan Klaim' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pantau Status dan Pengembalian' })).toBeTruthy();

    // Close via X
    fireEvent.click(screen.getByRole('button', { name: 'Tutup panduan' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    // Reopen and close via Tutup button
    fireEvent.click(guideBtn);
    fireEvent.click(screen.getByRole('button', { name: /Mengerti, Tutup/i }));
    expect(screen.queryByRole('dialog')).toBeNull();

    // Reopen and close via Escape
    fireEvent.click(guideBtn);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Reopen and close via backdrop click
    fireEvent.click(guideBtn);
    const backdrop = screen.getByRole('dialog').parentElement as HTMLElement;
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
