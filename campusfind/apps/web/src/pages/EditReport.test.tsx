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
  BACKEND_URL: 'https://campusfind-api.example',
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

  it('renders existing photos and uploads new photos as FormData while enforcing max 3 total', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const reportWithOneImage = {
        ...mockReport,
        Images: [
          {
            Id: 'img-1',
            FileName: 'existing-1.jpg',
            ImageUrl: 'https://storage.example/existing-1.jpg',
            SortOrder: 0,
          },
        ],
      };

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/categories') return Promise.resolve({ data: mockCategories });
        if (url === '/reports/rep-1') return Promise.resolve({ data: reportWithOneImage });
        return Promise.reject(new Error('Unexpected URL'));
      });
      vi.mocked(api.put).mockResolvedValueOnce({ data: reportWithOneImage });

      const { container } = renderEditReport();

      await waitFor(() => {
        expect(screen.getByText('03 · Dokumentasi Foto')).toBeTruthy();
      });

      // Existing photo is rendered and preserved
      expect(screen.getByAltText('Foto laporan 1')).toBeTruthy();
      expect(screen.getByText('1/3 foto')).toBeTruthy();

      const fileInput = container.querySelector('#edit-report-photos') as HTMLInputElement;

      // Reject invalid file format
      const invalidFile = new File(['bad'], 'dokumen.pdf', { type: 'application/pdf' });
      fireEvent.change(fileInput, { target: { files: [invalidFile] } });
      expect(screen.getByText(/Format file "dokumen.pdf" tidak didukung/i)).toBeTruthy();

      // Add 2 valid new photos (1 existing + 2 new = 3 max)
      const file1 = new File(['abc'], 'foto-depan.jpg', { type: 'image/jpeg' });
      const file2 = new File(['defg'], 'foto-samping.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [file1, file2] } });

      expect(screen.getByText('foto-depan.jpg')).toBeTruthy();
      expect(screen.getByText('foto-samping.png')).toBeTruthy();
      expect(screen.getByText('3/3 foto')).toBeTruthy();
      expect(screen.getByText(/Batas maksimum 3 foto per laporan telah tercapai/i)).toBeTruthy();
      expect((screen.getByRole('button', { name: /Pilih Foto/i }) as HTMLButtonElement).disabled).toBe(true);

      // Cancel one new photo -> slot reopens (2/3 foto)
      fireEvent.click(screen.getByRole('button', { name: 'Batalkan foto foto-samping.png' }));
      expect(screen.queryByText('foto-samping.png')).toBeNull();
      expect(screen.getByText('2/3 foto')).toBeTruthy();
      expect((screen.getByRole('button', { name: /Pilih Foto/i }) as HTMLButtonElement).disabled).toBe(false);

      // Submit with 1 new photo -> uses FormData multipart upload
      const form = container.querySelector('form') as HTMLFormElement;
      fireEvent.submit(form);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/reports/rep-1',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
      });

      const submittedFormData = vi.mocked(api.put).mock.calls[0][1] as FormData;
      expect(submittedFormData.get('Title')).toBe('Dompet Kulit Hitam');
      expect(submittedFormData.getAll('images')).toHaveLength(1);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });

  it('sends empty Brand string in FormData when user clears Brand while adding a new photo', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const reportWithExistingImage = {
        ...mockReport,
        Images: [
          {
            Id: 'img-old-1',
            FileName: 'existing-1.jpg',
            ImageUrl: 'https://storage.example/existing-1.jpg',
            SortOrder: 0,
          },
        ],
      };

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/categories') return Promise.resolve({ data: mockCategories });
        if (url === '/reports/rep-1') return Promise.resolve({ data: reportWithExistingImage });
        return Promise.reject(new Error('Unexpected URL'));
      });
      vi.mocked(api.put).mockResolvedValueOnce({ data: reportWithExistingImage });

      const { container } = renderEditReport();

      await waitFor(() => {
        expect(screen.getByAltText('Foto laporan 1')).toBeTruthy();
      });

      const brandInput = container.querySelector('input[name="Brand"]') as HTMLInputElement;
      const locationInput = container.querySelector('input[name="Location"]') as HTMLInputElement;
      const fileInput = container.querySelector('#edit-report-photos') as HTMLInputElement;

      // Clear Brand, update Location, add new photo
      fireEvent.change(brandInput, { target: { name: 'Brand', value: '' } });
      fireEvent.change(locationInput, { target: { name: 'Location', value: 'Gedung C Lt. 1' } });
      const newPhoto = new File(['photo-bytes'], 'foto-baru-1.jpg', { type: 'image/jpeg' });
      fireEvent.change(fileInput, { target: { files: [newPhoto] } });

      // Existing photo remains displayed alongside new photo (2/3 foto)
      expect(screen.getByAltText('Foto laporan 1')).toBeTruthy();
      expect(screen.getByText('foto-baru-1.jpg')).toBeTruthy();
      expect(screen.getByText('2/3 foto')).toBeTruthy();

      fireEvent.submit(container.querySelector('form') as HTMLFormElement);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/reports/rep-1',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
      });

      const submittedFormData = vi.mocked(api.put).mock.calls[0][1] as FormData;
      expect(submittedFormData.has('Brand')).toBe(true);
      expect(submittedFormData.get('Brand')).toBe('');
      expect(submittedFormData.get('Color')).toBe('Hitam');
      expect(submittedFormData.get('Title')).toBe('Dompet Kulit Hitam');
      expect(submittedFormData.get('CategoryId')).toBe('cat-2');
      expect(submittedFormData.get('Description')).toBe('Hilang di sekitar kantin pusat.');
      expect(submittedFormData.get('Location')).toBe('Gedung C Lt. 1');
      expect(submittedFormData.getAll('images')).toHaveLength(1);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });

  it('sends empty Color string in FormData when user clears Color while adding a new photo', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const reportWithExistingImage = {
        ...mockReport,
        Images: [
          {
            Id: 'img-old-1',
            FileName: 'existing-1.jpg',
            ImageUrl: 'https://storage.example/existing-1.jpg',
            SortOrder: 0,
          },
        ],
      };

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/categories') return Promise.resolve({ data: mockCategories });
        if (url === '/reports/rep-1') return Promise.resolve({ data: reportWithExistingImage });
        return Promise.reject(new Error('Unexpected URL'));
      });
      vi.mocked(api.put).mockResolvedValueOnce({ data: reportWithExistingImage });

      const { container } = renderEditReport();

      await waitFor(() => {
        expect(screen.getByAltText('Foto laporan 1')).toBeTruthy();
      });

      const colorInput = container.querySelector('input[name="Color"]') as HTMLInputElement;
      const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
      const fileInput = container.querySelector('#edit-report-photos') as HTMLInputElement;

      // Clear Color, update Title, add new photo
      fireEvent.change(colorInput, { target: { name: 'Color', value: '' } });
      fireEvent.change(titleInput, { target: { name: 'Title', value: 'Dompet Kulit Update' } });
      const newPhoto = new File(['photo-bytes-2'], 'foto-baru-2.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [newPhoto] } });

      expect(screen.getByAltText('Foto laporan 1')).toBeTruthy();
      expect(screen.getByText('foto-baru-2.png')).toBeTruthy();

      fireEvent.submit(container.querySelector('form') as HTMLFormElement);

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/reports/rep-1',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
      });

      const submittedFormData = vi.mocked(api.put).mock.calls[0][1] as FormData;
      expect(submittedFormData.has('Color')).toBe(true);
      expect(submittedFormData.get('Color')).toBe('');
      expect(submittedFormData.get('Brand')).toBe('Eiger');
      expect(submittedFormData.get('Title')).toBe('Dompet Kulit Update');
      expect(submittedFormData.get('CategoryId')).toBe('cat-2');
      expect(submittedFormData.get('Description')).toBe('Hilang di sekitar kantin pusat.');
      expect(submittedFormData.get('Location')).toBe('Kantin Pusat');
      expect(submittedFormData.getAll('images')).toHaveLength(1);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });

  it('marks saved photo for deletion, allows undo before save, confirms deletion, and sends RemoveImageIds', async () => {
    const reportWithTwoImages = {
      ...mockReport,
      Images: [
        { Id: 'img-1', FileName: 'a.jpg', ImageUrl: 'https://storage.example/a.jpg', SortOrder: 0 },
        { Id: 'img-2', FileName: 'b.jpg', ImageUrl: 'https://storage.example/b.jpg', SortOrder: 1 },
      ],
    };

    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === '/categories') return Promise.resolve({ data: mockCategories });
      if (url === '/reports/rep-1') return Promise.resolve({ data: reportWithTwoImages });
      return Promise.reject(new Error('Unexpected URL'));
    });
    vi.mocked(api.put).mockResolvedValueOnce({ data: { ...reportWithTwoImages, Images: [reportWithTwoImages.Images[1]] } });

    const { container } = renderEditReport();

    await waitFor(() => {
      expect(screen.getByText('2/3 foto')).toBeTruthy();
    });
    expect(screen.getAllByText('Foto Tersimpan')).toHaveLength(2);

    // Mark photo 1 for deletion -> does not call API yet
    fireEvent.click(screen.getByRole('button', { name: 'Hapus foto 1' }));
    expect(screen.getByText('Akan Dihapus')).toBeTruthy();
    expect(screen.getByText('1/3 foto')).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    // Undo deletion before save -> restores photo 1
    fireEvent.click(screen.getByRole('button', { name: 'Batalkan hapus foto 1' }));
    expect(screen.queryByText('Akan Dihapus')).toBeNull();
    expect(screen.getByText('2/3 foto')).toBeTruthy();

    // Mark photo 1 again and submit -> shows confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: 'Hapus foto 1' }));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    expect(screen.getByRole('dialog', { name: 'Konfirmasi penghapusan foto' })).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    // Cancel confirmation dialog -> still no request
    fireEvent.click(screen.getByRole('button', { name: 'Kembali' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.put).not.toHaveBeenCalled();

    // Submit again and confirm -> sends RemoveImageIds
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    fireEvent.click(screen.getByRole('button', { name: /Ya, Simpan Perubahan/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/reports/rep-1',
        expect.objectContaining({
          Title: 'Dompet Kulit Hitam',
          RemoveImageIds: ['img-1'],
        })
      );
      expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
    });
  });

  it('allows deleting 1 of 3 saved photos and adding 1 new photo simultaneously within the max-3 cap', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const reportWithThreeImages = {
        ...mockReport,
        Images: [
          { Id: 'img-1', FileName: 'a.jpg', ImageUrl: 'https://storage.example/a.jpg', SortOrder: 0 },
          { Id: 'img-2', FileName: 'b.jpg', ImageUrl: 'https://storage.example/b.jpg', SortOrder: 1 },
          { Id: 'img-3', FileName: 'c.jpg', ImageUrl: 'https://storage.example/c.jpg', SortOrder: 2 },
        ],
      };

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/categories') return Promise.resolve({ data: mockCategories });
        if (url === '/reports/rep-1') return Promise.resolve({ data: reportWithThreeImages });
        return Promise.reject(new Error('Unexpected URL'));
      });
      vi.mocked(api.put).mockResolvedValueOnce({ data: reportWithThreeImages });

      const { container } = renderEditReport();

      await waitFor(() => {
        expect(screen.getByText('3/3 foto')).toBeTruthy();
      });

      // Initially at 3/3 -> cannot add new photo
      expect((screen.getByRole('button', { name: /Pilih Foto/i }) as HTMLButtonElement).disabled).toBe(true);

      // Mark 1 saved photo for deletion -> 2/3, slot opens!
      fireEvent.click(screen.getByRole('button', { name: 'Hapus foto 2' }));
      expect(screen.getByText('2/3 foto')).toBeTruthy();
      expect((screen.getByRole('button', { name: /Pilih Foto/i }) as HTMLButtonElement).disabled).toBe(false);

      // Add 1 new photo -> back to 3/3
      const fileInput = container.querySelector('#edit-report-photos') as HTMLInputElement;
      const replacementPhoto = new File(['img-bytes'], 'pengganti.webp', { type: 'image/webp' });
      fireEvent.change(fileInput, { target: { files: [replacementPhoto] } });

      expect(screen.getByText('pengganti.webp')).toBeTruthy();
      expect(screen.getByText('3/3 foto')).toBeTruthy();
      expect((screen.getByRole('button', { name: /Pilih Foto/i }) as HTMLButtonElement).disabled).toBe(true);

      // Attempting to undo deletion while at 3/3 is prevented with a clear message
      fireEvent.click(screen.getByRole('button', { name: 'Batalkan hapus foto 2' }));
      expect(
        screen.getByText(/Batalkan salah satu foto baru terlebih dahulu untuk mengembalikan foto ini/i)
      ).toBeTruthy();

      // Submit & confirm -> sends multipart FormData with both RemoveImageIds and images
      fireEvent.submit(container.querySelector('form') as HTMLFormElement);
      fireEvent.click(screen.getByRole('button', { name: /Ya, Simpan Perubahan/i }));

      await waitFor(() => {
        expect(api.put).toHaveBeenCalledWith(
          '/reports/rep-1',
          expect.any(FormData),
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
      });

      const submittedFormData = vi.mocked(api.put).mock.calls[0][1] as FormData;
      expect(submittedFormData.get('RemoveImageIds')).toBe(JSON.stringify(['img-2']));
      expect(submittedFormData.getAll('images')).toHaveLength(1);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
