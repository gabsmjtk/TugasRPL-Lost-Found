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
    patch: vi.fn(),
    delete: vi.fn(),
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

  it('opens the Admin onboarding guide popup only on click and displays all 3 admin responsibilities', async () => {
    renderAdmin();

    const guideBtn = await screen.findByRole('button', { name: /Cara Penggunaan CampusFind/i });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(guideBtn);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Panduan Administrator/i })).toBeTruthy();
    expect(screen.getByText('Moderasi Laporan')).toBeTruthy();
    expect(screen.getByText('Verifikasi Klaim')).toBeTruthy();
    expect(screen.getByText('Catat Serah Terima')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Mengerti, Tutup/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('displays clear helper texts inside Verify Report, Decide Claim, and Record Handover modals', async () => {
    const approvedClaim = {
      ...sampleClaim,
      Id: 'clm-approved',
      ReportTitle: 'Kunci Motor Disetujui',
      Status: 'APPROVED',
    };

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/admin/dashboard') {
        return Promise.resolve({
          data: {
            ...mockDashboard,
            PendingReports: [sampleReport],
            PendingClaims: [sampleClaim],
          },
        });
      }
      if (url.startsWith('/admin/reports')) {
        return Promise.resolve({ data: { Data: [sampleReport] } });
      }
      if (url.startsWith('/admin/claims')) {
        return Promise.resolve({ data: { Data: [sampleClaim, approvedClaim] } });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderAdmin();

    // 1. Modal Verifikasi Laporan
    const verifyBtn = await screen.findByRole('button', { name: /^Verifikasi$/i });
    fireEvent.click(verifyBtn);
    expect(
      screen.getByText(
        /Periksa kejelasan informasi dan kesesuaian bukti laporan\. Jika disetujui, laporan akan muncul di katalog publik\. Jika ditolak, laporan tidak akan dipublikasikan\./i
      )
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));

    // 2. Modal Putuskan Klaim
    const decideBtn = screen.getByRole('button', { name: /^Putuskan$/i });
    fireEvent.click(decideBtn);
    expect(
      screen.getByText(
        /Bandingkan bukti kepemilikan dan ciri barang dengan informasi laporan\. Klaim yang disetujui akan mengubah status barang menjadi CLAIMED\. Berikan catatan keputusan yang jelas\./i
      )
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));

    // 3. Modal Catat Serah Terima (from Klaim tab with APPROVED claim)
    fireEvent.click(screen.getByRole('tab', { name: /Klaim/i }));
    const handoverBtn = await screen.findByRole('button', { name: /Handover/i });
    fireEvent.click(handoverBtn);
    expect(
      screen.getByText(
        /Gunakan fitur ini hanya setelah barang benar-benar diserahkan kepada penerima\. Setelah dicatat, status laporan menjadi RETURNED dan status klaim menjadi COMPLETED\./i
      )
    ).toBeTruthy();
  });

  it('supports Report Detail, Change Status (without ARCHIVED), Delete with backend error feedback, and Search + Pagination on Reports tab', async () => {
    const openReport = {
      ...sampleReport,
      Id: 'rep-open-1',
      Status: 'OPEN',
      Title: 'Laptop ThinkPad X1',
      Location: 'Perpustakaan Lt. 3',
      ReporterName: 'Citra Dewi',
    };

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/admin/dashboard') return Promise.resolve({ data: mockDashboard });
      if (url === '/admin/reports/rep-open-1') {
        return Promise.resolve({
          data: {
            ...openReport,
            CategoryName: 'Elektronik',
            Description: 'Tertinggal di meja baca utara.',
            ReporterEmail: 'citra@campus.ac.id',
            CreatedAt: '2026-11-18T10:00:00.000Z',
            EventAt: '2026-11-18T09:00:00.000Z',
            Images: [{ Id: 'img-1', FileName: 'laptop.jpg', ImageUrl: 'https://storage.example/laptop.jpg' }],
          },
        });
      }
      if (url.startsWith('/admin/reports')) {
        return Promise.resolve({ data: { Data: [openReport], Total: 25, Page: 1, TotalPages: 2 } });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    vi.mocked(api.patch).mockResolvedValueOnce({ data: { ...openReport, Status: 'MATCHED' } });
    vi.mocked(api.delete).mockRejectedValueOnce({
      response: { data: { Message: 'Laporan tidak dapat dihapus karena sudah memiliki klaim terkait' } },
    });

    renderAdmin('/admin?tab=reports');

    await waitFor(() => {
      expect(screen.getByText('Laptop ThinkPad X1')).toBeTruthy();
    });

    // Must never show ARCHIVED / Arsipkan option
    expect(screen.queryByText(/Arsipkan/i)).toBeNull();
    expect(screen.queryByText(/ARCHIVED/i)).toBeNull();

    // 1. Report Detail modal
    fireEvent.click(screen.getByRole('button', { name: /Detail/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports/rep-open-1');
      expect(screen.getByText('Tertinggal di meja baca utara.')).toBeTruthy();
      expect(screen.getByText('citra@campus.ac.id')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tutup detail laporan' }));

    // 2. Change Status modal (valid options only, no ARCHIVED)
    fireEvent.click(screen.getByRole('button', { name: /Ubah Status/i }));
    const statusSelect = screen.getByLabelText('Status Baru') as HTMLSelectElement;
    const optionValues = Array.from(statusSelect.options).map((o) => o.value);
    expect(optionValues).not.toContain('ARCHIVED');
    expect(optionValues).toContain('MATCHED');

    fireEvent.change(statusSelect, { target: { value: 'MATCHED' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Status' }));
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/admin/reports/rep-open-1/status', {
        Status: 'MATCHED',
        ModeratorNote: '',
      });
    });

    // 3. Delete Report confirmation + backend rejection reason shown clearly
    fireEvent.click(screen.getByRole('button', { name: /Hapus/i }));
    expect(screen.getByRole('dialog', { name: 'Konfirmasi Hapus Laporan' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ya, Hapus Laporan/i }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/admin/reports/rep-open-1');
      expect(
        screen.getAllByText('Laporan tidak dapat dihapus karena sudah memiliki klaim terkait').length
      ).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tutup konfirmasi hapus laporan' }));

    // 4. Search + Pagination without breaking filters
    const searchInput = screen.getByLabelText('Kata kunci pencarian laporan');
    fireEvent.change(searchInput, { target: { value: 'ThinkPad' } });
    fireEvent.submit(searchInput.closest('form') as HTMLFormElement);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20&Search=ThinkPad');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Halaman laporan berikutnya' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/reports?PageSize=20&Search=ThinkPad&Page=2');
    });
  });

  it('displays Claim Detail with decision, handover, and full resubmission history, plus Search, CANCELLED filter, and Pagination on Claims tab', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/admin/dashboard') return Promise.resolve({ data: mockDashboard });
      if (url === '/admin/claims/clm-10') {
        return Promise.resolve({
          data: {
            ...sampleClaim,
            Status: 'COMPLETED',
            DeciderName: 'Admin Moderasi',
            DecisionNote: 'Bukti sangat sesuai',
            DecidedAt: '2026-11-19T09:00:00.000Z',
            Handover: {
              Id: 'hnd-1',
              AdminName: 'Admin Serah Terima',
              RecipientName: 'Dika Pratama',
              HandoverLocation: 'Pos Satpam Utama',
              HandedOverAt: '2026-11-19T14:00:00.000Z',
              Note: 'KTM diverifikasi',
            },
            ClaimHistory: [
              {
                Id: 'clm-old',
                AttemptNumber: 1,
                Status: 'REJECTED',
                ProofAnswer: 'Bukti awal',
                OwnershipDescription: 'Ciri awal',
                ContactPhone: '08123456789',
                DecisionNote: 'Kurang spesifik',
                DeciderName: 'Admin Moderasi',
                DecidedAt: '2026-11-18T15:00:00.000Z',
                CreatedAt: '2026-11-18T11:00:00.000Z',
              },
              {
                Id: 'clm-10',
                AttemptNumber: 2,
                Status: 'COMPLETED',
                ProofAnswer: 'Ada goresan di casing kanan',
                OwnershipDescription: 'Dibeli bulan lalu',
                ContactPhone: '08123456789',
                DecisionNote: 'Bukti sangat sesuai',
                DeciderName: 'Admin Moderasi',
                DecidedAt: '2026-11-19T09:00:00.000Z',
                CreatedAt: '2026-11-19T08:00:00.000Z',
              },
            ],
          },
        });
      }
      if (url.startsWith('/admin/claims')) {
        return Promise.resolve({ data: { Data: [sampleClaim], Total: 30, Page: 1, TotalPages: 2 } });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    renderAdmin('/admin?tab=claims');

    await waitFor(() => {
      expect(screen.getByText('Earphone Putih')).toBeTruthy();
    });

    // Open Claim Detail modal
    fireEvent.click(screen.getByRole('button', { name: /Detail/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/claims/clm-10');
      expect(screen.getByText('Admin Moderasi')).toBeTruthy();
      expect(screen.getByText('Pos Satpam Utama')).toBeTruthy();
      expect(screen.getByText('Admin Serah Terima')).toBeTruthy();
      expect(screen.getByText('Percobaan #1')).toBeTruthy();
      expect(screen.getByText('Percobaan #2')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tutup detail klaim' }));

    // Filter by CANCELLED status + Search + Pagination
    fireEvent.click(screen.getByRole('button', { name: 'Dibatalkan' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/claims?PageSize=20&Status=CANCELLED');
    });

    const claimSearch = screen.getByLabelText('Kata kunci pencarian klaim');
    fireEvent.change(claimSearch, { target: { value: 'Dika' } });
    fireEvent.submit(claimSearch.closest('form') as HTMLFormElement);
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/claims?PageSize=20&Status=CANCELLED&Search=Dika');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Halaman klaim berikutnya' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/admin/claims?PageSize=20&Status=CANCELLED&Search=Dika&Page=2'
      );
    });
  });

  it('shows Pengajuan Temuan in Report Detail, processes finding decision, and displays Admin Audit Log tab', async () => {
    const lostReport = {
      ...sampleReport,
      Id: 'rep-lost-9',
      Type: 'LOST',
      Status: 'OPEN',
      Title: 'Dompet Kulit Coklat',
    };

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/admin/dashboard') return Promise.resolve({ data: mockDashboard });
      if (url === '/admin/reports/rep-lost-9') {
        return Promise.resolve({
          data: {
            ...lostReport,
            CategoryName: 'Dokumen',
            Description: 'Hilang di perpustakaan',
            ReporterEmail: 'rani@campus.ac.id',
            CreatedAt: '2026-12-01T10:00:00.000Z',
            EventAt: '2026-12-01T09:00:00.000Z',
            Images: [],
            Findings: [
              {
                Id: 'find-9',
                ReportId: 'rep-lost-9',
                FinderId: 'usr-finder',
                FinderName: 'Andi Penemu',
                ContactPhone: '081255556666',
                FoundAt: '2026-12-02T10:00:00.000Z',
                FoundLocation: 'Lobi Gedung A',
                ItemCondition: 'Baik',
                Description: 'Ada kartu perpustakaan di dalam',
                Status: 'PENDING',
                CreatedAt: '2026-12-02T11:00:00.000Z',
              },
            ],
          },
        });
      }
      if (url.startsWith('/admin/reports')) {
        return Promise.resolve({ data: { Data: [lostReport], Total: 1, Page: 1, TotalPages: 1 } });
      }
      if (url.startsWith('/admin/audit-logs')) {
        return Promise.resolve({
          data: {
            Data: [
              {
                Id: 'log-1',
                ActorId: 'admin-1',
                ActorName: 'Admin Kampus',
                ActorEmail: 'admin@campus.ac.id',
                ActorRole: 'ADMIN',
                EntityType: 'FindingReport',
                EntityId: 'find-9',
                Action: 'DECIDE_FINDING',
                Details: { Status: 'APPROVED', ReportTitle: 'Dompet Kulit Coklat' },
                CreatedAt: '2026-12-02T12:00:00.000Z',
              },
            ],
            Total: 1,
            Page: 1,
            TotalPages: 1,
          },
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });
    vi.mocked(api.patch).mockResolvedValueOnce({ data: { Id: 'find-9', Status: 'APPROVED' } });

    renderAdmin('/admin?tab=reports');

    await waitFor(() => expect(screen.getByText('Dompet Kulit Coklat')).toBeTruthy());

    // Open Report Detail -> Pengajuan Temuan subsection appears
    fireEvent.click(screen.getByRole('button', { name: /Detail/i }));
    await waitFor(() => {
      expect(screen.getByText('Andi Penemu')).toBeTruthy();
      expect(screen.getByText('Lobi Gedung A')).toBeTruthy();
      expect(screen.getByText(/081255556666/)).toBeTruthy();
    });

    // Process finding decision
    fireEvent.click(screen.getByRole('button', { name: 'Proses Pengajuan' }));
    fireEvent.change(screen.getByLabelText(/Catatan Keputusan/i), {
      target: { value: 'Bukti temuan sesuai dengan ciri laporan' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Keputusan' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/admin/findings/find-9/decision', {
        Status: 'APPROVED',
        DecisionNote: 'Bukti temuan sesuai dengan ciri laporan',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Tutup detail laporan' }));

    // Open Audit Log tab
    fireEvent.click(screen.getByRole('tab', { name: /Audit Log/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/admin/audit-logs?PageSize=20');
      expect(screen.getByText('DECIDE_FINDING')).toBeTruthy();
      expect(screen.getByText('Admin Kampus')).toBeTruthy();
    });
  });
});
