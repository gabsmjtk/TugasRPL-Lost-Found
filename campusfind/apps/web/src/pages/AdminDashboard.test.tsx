import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Role } from '@campusfind/shared';
import AdminDashboard from './AdminDashboard';
import api from '../services/api';

const mockAdminAuth = {
  user: {
    Id: 'admin-1',
    Name: 'Admin Kampus',
    Email: 'admin@campus.ac.id',
    Role: Role.ADMIN,
    IsActive: true,
    CreatedAt: '2026-11-01T00:00:00.000Z',
    UpdatedAt: '2026-11-01T00:00:00.000Z',
  },
  token: 'admin-token',
  isLoading: false,
  login: vi.fn(),
  logout: vi.fn(),
};

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockAdminAuth,
}));

vi.mock('../services/api', () => ({
  BACKEND_URL: 'https://campusfind-api.example',
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockDashboard = {
  Summary: {
    PendingReportsCount: 4,
    OpenReportsCount: 11,
    PendingClaimsCount: 3,
    ReturnedItemsCount: 9,
  },
  PendingReports: [],
  PendingClaims: [],
};

const sampleReport = {
  Id: 'rep-10',
  Type: 'LOST',
  Status: 'PENDING',
  Title: 'Kunci Motor Honda',
  CategoryName: 'Kunci',
  Location: 'Parkiran Utara',
  EventAt: '2026-11-18T10:00:00.000Z',
  ReporterName: 'Rani A.',
};

const sampleClaim = {
  Id: 'clm-10',
  ReportId: 'rep-20',
  ReportTitle: 'Earphone Putih',
  ClaimantName: 'Dika Pratama',
  ProofAnswer: 'Ada goresan di casing kanan',
  OwnershipDescription: 'Dibeli bulan lalu',
  ContactPhone: '08123456789',
  Status: 'PENDING',
  CreatedAt: '2026-11-18T11:00:00.000Z',
};

const renderAdmin = (initialUrl = '/admin') =>
  render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <Routes>
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </MemoryRouter>
  );

describe('AdminDashboard KPI Interactive Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/admin/dashboard') {
        return Promise.resolve({ data: mockDashboard });
      }
      if (url.startsWith('/admin/reports')) {
        return Promise.resolve({ data: { Data: [sampleReport] } });
      }
      if (url.startsWith('/admin/claims')) {
        return Promise.resolve({ data: { Data: [sampleClaim] } });
      }
      if (url === '/categories') {
        return Promise.resolve({ data: [{ Id: 'cat-1', Name: 'Elektronik' }] });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('navigates all 4 KPI cards to the exact tab and backend status filter, and clears filter cleanly', async () => {
    renderAdmin();

    await waitFor(() => {
      expect(screen.getByText(/Panel/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Laporan Pending/i })).toBeTruthy();
    });

    // 1. Laporan Pending -> tab reports, Status=PENDING
    fireEvent.click(screen.getByRole('button', { name: /Laporan Pending/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20&Status=PENDING');
    });
    expect(screen.getByText(/Filter aktif:/)).toBeTruthy();

    // Return to Ringkasan and test 2. Laporan Aktif -> tab reports, Status=OPEN
    fireEvent.click(screen.getByRole('tab', { name: /Ringkasan/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Laporan Aktif/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Laporan Aktif/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20&Status=OPEN');
    });

    // Return to Ringkasan and test 3. Klaim Pending -> tab claims, Status=PENDING
    fireEvent.click(screen.getByRole('tab', { name: /Ringkasan/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Klaim Pending/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Klaim Pending/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/claims?PageSize=20&Status=PENDING');
    });
    expect(screen.getByText('Earphone Putih')).toBeTruthy();

    // Return to Ringkasan and test 4. Barang Dikembalikan -> tab reports, Status=RETURNED (no fake handover tab)
    fireEvent.click(screen.getByRole('tab', { name: /Ringkasan/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Barang Dikembalikan/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Barang Dikembalikan/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20&Status=RETURNED');
    });

    // Clear filter -> Tampilkan Semua
    fireEvent.click(screen.getByRole('button', { name: /Tampilkan Semua/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20');
    });
  });

  it('restores tab and status filter from URL query params on reload', async () => {
    renderAdmin('/admin?tab=claims&status=PENDING');

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/claims?PageSize=20&Status=PENDING');
    });
    expect(screen.getByText('Earphone Putih')).toBeTruthy();
    expect(screen.getByText(/Filter aktif: Status Menunggu \(PENDING\)/i)).toBeTruthy();
  });
});
