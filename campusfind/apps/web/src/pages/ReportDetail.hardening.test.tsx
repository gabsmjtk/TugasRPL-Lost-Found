import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ReportDetail from './ReportDetail';
import api from '../services/api';
import { getClaimDraftKey } from '../utils/draftStorage';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { Id: 'student-claimant', Name: 'Siti', Role: 'STUDENT' },
  }),
}));

const foundReportFixture = {
  Id: 'rep-found-1',
  Type: 'FOUND',
  Status: 'OPEN',
  Title: 'Laptop ASUS Zenbook Hitam',
  CategoryName: 'Elektronik',
  Location: 'Perpustakaan Lt. 2',
  EventAt: '2026-12-09T10:00:00.000Z',
  CreatedAt: '2026-12-09T10:05:00.000Z',
  UpdatedAt: '2026-12-09T10:05:00.000Z',
  Description: 'Ditemukan laptop ASUS warna hitam di meja baca.',
  Brand: 'ASUS',
  Color: 'Hitam',
  ReporterName: 'Budi S.',
  ReporterId: 'student-finder',
  Images: [],
  SimilarReports: [
    {
      Id: 'rep-lost-99',
      Title: 'Hilang Laptop ASUS Zenbook',
      Type: 'LOST',
      Status: 'OPEN',
      Location: 'Perpustakaan Lantai 2',
      CategoryName: 'Elektronik',
      MatchScore: 92,
      MatchReasons: ['Kategori sama', 'Merek cocok', 'Lokasi berdekatan'],
    },
  ],
};

describe('ReportDetail — Smart Matching UI, Claim Draft Autosave & Anti-Spam Lock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    (api.get as any).mockResolvedValue({ data: foundReportFixture });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={['/reports/rep-found-1']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

  it('displays Smart Matching score and match reasons on SimilarReports', async () => {
    renderPage();

    expect(await screen.findByText('Hilang Laptop ASUS Zenbook')).toBeTruthy();
    expect(screen.getByText('92% cocok')).toBeTruthy();
    expect(screen.getByText('Merek cocok')).toBeTruthy();
    expect(screen.getByText('Lokasi berdekatan')).toBeTruthy();
  });

  it('restores claim draft after refresh, prevents double-submit via useRef lock, and clears draft on success', async () => {
    const draftKey = getClaimDraftKey('rep-found-1');
    window.localStorage.setItem(
      draftKey,
      JSON.stringify({
        ProofAnswer: 'Wallpaper layar kunci foto kucing putih',
        OwnershipDescription: 'Ada goresan kecil di sudut kiri bawah',
        ContactPhone: '081234567890',
      })
    );

    let resolvePost!: (v: any) => void;
    (api.post as any).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        })
    );

    const { container } = renderPage();
    const openBtn = await screen.findByRole('button', { name: /Ajukan Klaim/i });
    fireEvent.click(openBtn);

    expect(screen.getByText('Draft dipulihkan')).toBeTruthy();
    expect(screen.getByDisplayValue('Wallpaper layar kunci foto kucing putih')).toBeTruthy();

    const claimForm = container.querySelector('form')!;
    fireEvent.submit(claimForm);
    fireEvent.submit(claimForm);

    expect(api.post).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvePost({ data: { Id: 'claim-1' } });
    });

    await waitFor(() => {
      expect(window.localStorage.getItem(draftKey)).toBeNull();
    });
  });
});
