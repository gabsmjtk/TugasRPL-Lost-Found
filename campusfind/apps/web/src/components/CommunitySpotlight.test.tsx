import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CommunitySpotlight, {
  SPOTLIGHT_INTERVAL_MS,
  SpotlightReport,
} from './CommunitySpotlight';

const makeReport = (overrides: Partial<SpotlightReport>): SpotlightReport => ({
  Id: 'rep-1',
  Type: 'LOST',
  Status: 'OPEN',
  Title: 'Laporan Default',
  CategoryName: 'Elektronik',
  Location: 'Gedung Utama',
  ImageUrl: null,
  ...overrides,
});

describe('CommunitySpotlight', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('rotates automatically every 10 seconds and loops back to the first item after the last', () => {
    const reports: SpotlightReport[] = [
      makeReport({
        Id: 'rep-1',
        Title: 'ASUS Zenbook DUO',
        CategoryName: 'Elektronik',
        ImageUrl: 'https://cdn.example.com/zenbook.jpg',
      }),
      makeReport({
        Id: 'rep-2',
        Title: 'Menemukan Dompet Hitam',
        Type: 'FOUND',
        CategoryName: 'Dompet',
        ImageUrl: null,
      }),
      makeReport({
        Id: 'rep-3',
        Title: 'Kunci Motor Hilang',
        Type: 'LOST',
        CategoryName: 'Kunci',
        ImageUrl: null,
      }),
    ];

    render(
      <MemoryRouter>
        <CommunitySpotlight reports={reports} />
      </MemoryRouter>
    );

    // Item 1: real photo, correct detail link
    const getCard = () => screen.getByTestId('community-spotlight-card');
    expect(getCard().getAttribute('href')).toBe('/reports/rep-1');
    expect(getCard().textContent).toContain('ASUS Zenbook DUO');
    expect(getCard().querySelector('img[data-media-kind="photo"]')).toBeTruthy();

    // Still item 1 at 9.9 seconds
    act(() => {
      vi.advanceTimersByTime(SPOTLIGHT_INTERVAL_MS - 100);
    });
    expect(getCard().getAttribute('href')).toBe('/reports/rep-1');

    // Rotates to item 2 at 10 seconds (illustration fallback + Ilustrasi label)
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(getCard().getAttribute('href')).toBe('/reports/rep-2');
    expect(getCard().textContent).toContain('Menemukan Dompet Hitam');
    expect(getCard().textContent).toContain('Ilustrasi');
    expect(
      getCard().querySelector('img[data-illustration-key="wallet"]')
    ).toBeTruthy();

    // Rotates to item 3 after another 10 seconds
    act(() => {
      vi.advanceTimersByTime(SPOTLIGHT_INTERVAL_MS);
    });
    expect(getCard().getAttribute('href')).toBe('/reports/rep-3');
    expect(getCard().textContent).toContain('Kunci Motor Hilang');
    expect(
      getCard().querySelector('img[data-illustration-key="keys"]')
    ).toBeTruthy();

    // Loops back to item 1 after the last item
    act(() => {
      vi.advanceTimersByTime(SPOTLIGHT_INTERVAL_MS);
    });
    expect(getCard().getAttribute('href')).toBe('/reports/rep-1');
    expect(getCard().textContent).toContain('ASUS Zenbook DUO');
  });

  it('filters out non-public, rejected, pending, and deleted reports', () => {
    const reports: SpotlightReport[] = [
      makeReport({ Id: 'pending-1', Status: 'PENDING', Title: 'Laptop Belum Verifikasi' }),
      makeReport({ Id: 'rejected-1', Status: 'REJECTED', Title: 'Barang Ditolak' }),
      makeReport({
        Id: 'deleted-1',
        Status: 'OPEN',
        Title: 'Barang Terhapus',
        DeletedAt: '2026-12-01T00:00:00.000Z',
      }),
      makeReport({
        Id: 'deleted-2',
        Status: 'OPEN',
        Title: 'Barang Flag Hapus',
        IsDeleted: true,
      }),
      makeReport({ Id: 'public-1', Status: 'OPEN', Title: 'Dompet Kulit Publik' }),
    ];

    render(
      <MemoryRouter>
        <CommunitySpotlight reports={reports} />
      </MemoryRouter>
    );

    const card = screen.getByTestId('community-spotlight-card');
    expect(card.getAttribute('href')).toBe('/reports/public-1');
    expect(card.textContent).toContain('Dompet Kulit Publik');
    expect(screen.queryByText('Laptop Belum Verifikasi')).toBeNull();
    expect(screen.queryByText('Barang Ditolak')).toBeNull();
    expect(screen.queryByText('Barang Terhapus')).toBeNull();
    expect(screen.queryByText('Barang Flag Hapus')).toBeNull();
  });

  it('renders empty state when no eligible reports exist', () => {
    const ineligibleReports: SpotlightReport[] = [
      makeReport({ Id: 'p1', Status: 'PENDING', Title: 'Belum Disetujui' }),
      makeReport({ Id: 'r1', Status: 'REJECTED', Title: 'Ditolak Admin' }),
    ];

    render(
      <MemoryRouter>
        <CommunitySpotlight reports={ineligibleReports} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('community-spotlight-empty')).toBeTruthy();
    expect(screen.getByText('Belum ada laporan terverifikasi')).toBeTruthy();
    expect(screen.queryByTestId('community-spotlight-card')).toBeNull();
  });

  it('does not create an interval timer when only one eligible report exists', () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const singleReport = [
      makeReport({ Id: 'only-1', Status: 'OPEN', Title: 'Satu-Satunya Laporan' }),
    ];

    render(
      <MemoryRouter>
        <CommunitySpotlight reports={singleReport} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('community-spotlight-card').getAttribute('href')).toBe(
      '/reports/only-1'
    );
    expect(screen.queryByTestId('community-spotlight-next')).toBeNull();
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it('cleans up its interval timer on unmount and avoids duplicate timers on re-render', () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const reports = [
      makeReport({ Id: 'r-1', Title: 'Barang Pertama' }),
      makeReport({ Id: 'r-2', Title: 'Barang Kedua' }),
    ];

    const { rerender, unmount } = render(
      <MemoryRouter>
        <CommunitySpotlight reports={reports} />
      </MemoryRouter>
    );

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    // Re-render with a new array reference of the same length should NOT create a duplicate timer
    rerender(
      <MemoryRouter>
        <CommunitySpotlight reports={[...reports]} />
      </MemoryRouter>
    );
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });
});
