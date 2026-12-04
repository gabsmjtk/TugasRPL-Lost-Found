import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Reports from './Reports';
import api from '../services/api';

vi.mock('../services/api', () => ({
  BACKEND_URL: 'https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app',
  default: {
    get: vi.fn(),
  },
}));

const iphoneReport = {
  Id: 'rep-iphone-18',
  Type: 'LOST',
  Status: 'OPEN',
  Title: 'Iphone 18 Pro Max Burgundy',
  CategoryName: 'Elektronik',
  Location: 'Gedung Kuliah Umum',
  EventAt: '2026-11-20T09:00:00.000Z',
  CreatedAt: '2026-11-20T09:30:00.000Z',
  ReporterName: 'Mahasiswa',
};

const renderReports = (initialUrl = '/reports') =>
  render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <Routes>
        <Route path="/reports" element={<Reports />} />
      </Routes>
    </MemoryRouter>
  );

describe('Reports Page Search Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it.each(['iphone', 'IPHONE', 'Iphone'])(
    'sends Search=%s to API and renders "Iphone 18 Pro Max Burgundy"',
    async (keyword) => {
      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/categories') {
          return Promise.resolve({ data: [{ Id: 'cat-1', Name: 'Elektronik' }] });
        }
        if (url.startsWith('/reports?')) {
          return Promise.resolve({
            data: {
              Data: [iphoneReport],
              Total: 1,
              Page: 1,
              PageSize: 9,
              TotalPages: 1,
            },
          });
        }
        return Promise.reject(new Error(`Unexpected url: ${url}`));
      });

      const { container } = renderReports();

      await waitFor(() => {
        expect(screen.getByText('Iphone 18 Pro Max Burgundy')).toBeTruthy();
      });

      const searchInput = container.querySelector('input[type="text"]') as HTMLInputElement;
      const form = container.querySelector('form') as HTMLFormElement;

      fireEvent.change(searchInput, { target: { value: keyword } });
      fireEvent.submit(form);

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          `/reports?Search=${keyword}&Sort=newest&Page=1&PageSize=9`
        );
      });

      expect(screen.getByText('Iphone 18 Pro Max Burgundy')).toBeTruthy();
    }
  );
});


describe('Reports Page Pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: [] });
      if (url.includes('Page=2')) {
        return Promise.resolve({
          data: { Data: [iphoneReport], Total: 10, Page: 2, PageSize: 9, TotalPages: 2 },
        });
      }
      if (url.startsWith('/reports?')) {
        return Promise.resolve({
          data: { Data: [iphoneReport], Total: 10, Page: 1, PageSize: 9, TotalPages: 2 },
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });
  });

  afterEach(() => cleanup());

  it('moves to the next page and requests the correct page from the API', async () => {
    renderReports();

    expect(await screen.findByText('Halaman 1 dari 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));

    expect(await screen.findByText('Halaman 2 dari 2')).toBeTruthy();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/reports?Sort=newest&Page=2&PageSize=9');
    });
  });
});

describe('Reports Page Status Filter Chip & AnimatedSelect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') {
        return Promise.resolve({
          data: [
            { Id: 'cat-1', Name: 'Elektronik' },
            { Id: 'cat-2', Name: 'Dokumen' },
          ],
        });
      }
      if (url.startsWith('/reports?')) {
        return Promise.resolve({
          data: { Data: [iphoneReport], Total: 1, Page: 1, PageSize: 9, TotalPages: 1 },
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });
  });

  afterEach(() => cleanup());

  it('reads Status=RETURNED from URL, displays active status chip, and clears Status on click', async () => {
    renderReports('/reports?Status=RETURNED');

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/reports?Status=RETURNED&Sort=newest&Page=1&PageSize=9');
    });

    expect(screen.getByText(/Status: Dikembalikan/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Hapus filter status/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/reports?Sort=newest&Page=1&PageSize=9');
    });
  });

  it('updates sort query via custom AnimatedSelect dropdown', async () => {
    renderReports('/reports');

    await waitFor(() => {
      expect(screen.getByText('Iphone 18 Pro Max Burgundy')).toBeTruthy();
    });

    const sortTrigger = screen.getByRole('button', { name: /Urutkan laporan/i });
    fireEvent.click(sortTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Paling lama' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/reports?Sort=oldest&Page=1&PageSize=9');
    });
  });

  it('renders item illustration with "Ilustrasi" badge for reports without photos and real photo when available', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') {
        return Promise.resolve({
          data: [
            { Id: 'cat-1', Name: 'Elektronik' },
            { Id: 'cat-2', Name: 'Kunci' },
          ],
        });
      }
      if (url.startsWith('/reports?')) {
        return Promise.resolve({
          data: {
            Data: [
              {
                ...iphoneReport,
                Id: 'rep-with-photo',
                Title: 'ASUS Zenbook DUO',
                ImageUrl: 'https://cdn.example.com/asus.jpg',
              },
              {
                ...iphoneReport,
                Id: 'rep-no-photo',
                Title: 'Kunci Motor Hilang',
                CategoryName: 'Kunci',
                ImageUrl: null,
              },
            ],
            Total: 2,
            Page: 1,
            PageSize: 9,
            TotalPages: 1,
          },
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    renderReports('/reports');

    await waitFor(() => {
      expect(screen.getByText('ASUS Zenbook DUO')).toBeTruthy();
      expect(screen.getByText('Kunci Motor Hilang')).toBeTruthy();
    });

    const realPhoto = screen.getByRole('img', { name: 'ASUS Zenbook DUO' });
    expect(realPhoto.getAttribute('src')).toBe('https://cdn.example.com/asus.jpg');
    expect(realPhoto.getAttribute('data-media-kind')).toBe('photo');

    const illustration = screen.getByRole('img', { name: /Ilustrasi Kunci — Kunci Motor Hilang/i });
    expect(illustration.getAttribute('data-media-kind')).toBe('illustration');
    expect(illustration.getAttribute('data-illustration-key')).toBe('keys');
    expect(screen.getAllByText('Ilustrasi').length).toBe(1);
  });
});
