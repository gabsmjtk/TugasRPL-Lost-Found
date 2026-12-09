import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CommunityActivity from './CommunityActivity';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('CommunityActivity Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom does not implement CanvasRenderingContext2D; this page test is not a canvas test.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as any);
    vi.mocked(api.get).mockResolvedValue({
      data: {
        Total: 2,
        Data: [
          {
            Id: 'act-1',
            Category: 'REPORT_VERIFIED',
            Title: 'Laporan barang hilang telah diverifikasi',
            Message: 'Laporan barang hilang telah diverifikasi: "Laptop ThinkPad".',
            ReportId: 'rep-1',
            ReportTitle: 'Laptop ThinkPad',
            CategoryName: 'Elektronik',
            Location: 'Perpustakaan',
            ReportType: 'LOST',
            CreatedAt: '2026-12-03T10:00:00.000Z',
          },
          {
            Id: 'act-2',
            Category: 'ITEM_RETURNED',
            Title: 'Barang berhasil dikembalikan kepada pemiliknya',
            Message: 'Barang "Kunci Motor" telah tercatat dikembalikan kepada pemiliknya.',
            ReportId: 'rep-2',
            CreatedAt: '2026-12-03T09:00:00.000Z',
          },
        ],
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders sanitized public community activities and filters by category', async () => {
    render(
      <MemoryRouter>
        <CommunityActivity />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Laporan barang hilang telah diverifikasi')).toBeTruthy();
      expect(screen.getByText('Laptop ThinkPad')).toBeTruthy();
      expect(screen.getByText('Kategori: Elektronik')).toBeTruthy();
      expect(screen.getByText('Lokasi: Perpustakaan')).toBeTruthy();
      expect(screen.getByText('Barang berhasil dikembalikan kepada pemiliknya')).toBeTruthy();
      expect(screen.getByText('Barang "Kunci Motor" telah tercatat dikembalikan kepada pemiliknya.')).toBeTruthy();
      expect(screen.getAllByRole('link', { name: 'Lihat Laporan' })).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Barang Dikembalikan' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/reports/activities?Limit=30&Category=ITEM_RETURNED');
    });
  });
});
