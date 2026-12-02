import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Role } from '@campusfind/shared';
import EditReport from './EditReport';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockCategories = [
  { Id: 'cat-1', Name: 'Elektronik' },
  { Id: 'cat-2', Name: 'Dokumen' },
];

const mockReport = {
  Id: 'rep-1',
  ReporterId: 'user-1',
  Status: 'OPEN',
  Title: 'Dompet Kulit Hitam',
  CategoryId: 'cat-2',
  Brand: 'Eiger',
  Color: 'Hitam',
  Description: 'Hilang di sekitar kantin pusat.',
  Location: 'Kantin Pusat',
  EventAt: '2026-11-10T08:30:00.000Z',
};

const renderEditReport = (reportId = 'rep-1') =>
  render(
    <MemoryRouter initialEntries={[`/reports/edit/${reportId}`]}>
      <Routes>
        <Route path="/reports/edit/:id" element={<EditReport />} />
      </Routes>
    </MemoryRouter>
  );

describe('EditReport Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        Id: 'user-1',
        Name: 'Mahasiswa',
        Email: 'mhs@campus.ac.id',
        StudentNumber: '12345678',
        Role: Role.STUDENT,
        IsActive: true,
        CreatedAt: '2026-11-01T00:00:00.000Z',
        UpdatedAt: '2026-11-01T00:00:00.000Z',
      },
      token: 'fake-token',
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('loads categories and report data into form inputs', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') return Promise.resolve({ data: mockReport });
      return Promise.reject(new Error('Unexpected URL'));
    });

    const { container } = renderEditReport();

    await waitFor(() => {
      expect(screen.getByText('Edit Laporan')).toBeTruthy();
    });

    expect(api.get).toHaveBeenCalledWith('/categories');
    expect(api.get).toHaveBeenCalledWith('/reports/rep-1');

    const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
    const categorySelect = container.querySelector('select[name="CategoryId"]') as HTMLSelectElement;
    const brandInput = container.querySelector('input[name="Brand"]') as HTMLInputElement;
    const locationInput = container.querySelector('input[name="Location"]') as HTMLInputElement;

    expect(titleInput.value).toBe('Dompet Kulit Hitam');
    expect(categorySelect.value).toBe('cat-2');
    expect(brandInput.value).toBe('Eiger');
    expect(locationInput.value).toBe('Kantin Pusat');
  });

  it('shows ownership error when logged-in user is not the reporter', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') {
        return Promise.resolve({ data: { ...mockReport, ReporterId: 'other-user' } });
      }
      return Promise.reject(new Error('Unexpected URL'));
    });

    renderEditReport();

    await waitFor(() => {
      expect(
        screen.getByText('Anda tidak memiliki izin untuk mengedit laporan ini.')
      ).toBeTruthy();
    });
  });

  it('shows status error when report status is not editable', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') {
        return Promise.resolve({ data: { ...mockReport, Status: 'RESOLVED' } });
      }
      return Promise.reject(new Error('Unexpected URL'));
    });

    renderEditReport();

    await waitFor(() => {
      expect(screen.getByText('Laporan tidak dapat diedit pada status ini.')).toBeTruthy();
    });
  });

  it('updates form fields, submits PUT request, and navigates to report detail', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') return Promise.resolve({ data: mockReport });
      return Promise.reject(new Error('Unexpected URL'));
    });
    vi.mocked(api.put).mockResolvedValueOnce({ data: { ...mockReport, Title: 'Dompet Baru' } });

    const { container } = renderEditReport();

    await waitFor(() => {
      expect(container.querySelector('input[name="Title"]')).toBeTruthy();
    });

    const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
    const locationInput = container.querySelector('input[name="Location"]') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    fireEvent.change(titleInput, { target: { name: 'Title', value: 'Dompet Baru' } });
    fireEvent.change(locationInput, { target: { name: 'Location', value: 'Perpustakaan' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/reports/rep-1',
        expect.objectContaining({
          Title: 'Dompet Baru',
          Location: 'Perpustakaan',
        })
      );
      expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
    });
  });

  it('shows error message when initial load fails', async () => {
    vi.mocked(api.get).mockRejectedValueOnce({
      response: { data: { Message: 'Laporan tidak ditemukan' } },
    });

    renderEditReport();

    await waitFor(() => {
      expect(screen.getByText('Laporan tidak ditemukan')).toBeTruthy();
    });
  });

  it('shows error message when submit fails', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') return Promise.resolve({ data: mockReport });
      return Promise.reject(new Error('Unexpected URL'));
    });
    vi.mocked(api.put).mockRejectedValueOnce({
      response: { data: { Message: 'Gagal menyimpan perubahan ke server' } },
    });

    const { container } = renderEditReport();

    await waitFor(() => {
      expect(container.querySelector('form')).toBeTruthy();
    });

    const form = container.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('Gagal menyimpan perubahan ke server')).toBeTruthy();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
