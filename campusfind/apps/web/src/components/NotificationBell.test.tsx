import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import api from '../services/api';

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
    patch: vi.fn(),
  },
}));

describe('NotificationBell Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('displays unread badge, marks single notification read, marks all read, and navigates on click', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        UnreadCount: 2,
        Data: [
          {
            Id: 'n-1',
            Type: 'REPORT_APPROVED',
            Title: 'Laporan Anda Disetujui',
            Message: 'Laporan Laptop telah aktif.',
            Link: '/reports/rep-1',
            IsRead: false,
            CreatedAt: '2026-12-03T10:00:00.000Z',
          },
          {
            Id: 'n-2',
            Type: 'FINDING_SUBMITTED',
            Title: 'Ada Informasi Penemuan Barang Anda',
            Message: 'Pengguna mengirim informasi penemuan.',
            Link: '/reports/rep-2',
            IsRead: false,
            CreatedAt: '2026-12-03T09:00:00.000Z',
          },
        ],
      },
    });
    vi.mocked(api.patch).mockResolvedValue({ data: { IsRead: true } });

    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('2 notifikasi belum dibaca')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Notifikasi \(2 belum dibaca\)/i }));
    expect(screen.getByText('Laporan Anda Disetujui')).toBeTruthy();
    expect(screen.getByText('Ada Informasi Penemuan Barang Anda')).toBeTruthy();

    // Mark single notification read
    fireEvent.click(screen.getByRole('button', { name: 'Tandai dibaca: Laporan Anda Disetujui' }));
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/me/notifications/n-1/read');
    });

    // Mark all read
    fireEvent.click(screen.getByRole('button', { name: /Tandai semua dibaca/i }));
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/me/notifications/read-all');
    });

    // Click notification item navigates to target link
    fireEvent.click(screen.getByText('Laporan Anda Disetujui'));
    expect(mockNavigate).toHaveBeenCalledWith('/reports/rep-1');
  });
});
