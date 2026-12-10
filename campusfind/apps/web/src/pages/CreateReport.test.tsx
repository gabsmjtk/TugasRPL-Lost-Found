import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CreateReport from './CreateReport';
import api from '../services/api';
import { CREATE_REPORT_DRAFT_KEY } from '../utils/draftStorage';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('CreateReport — Anti-Spam Submit Lock & Autosave Draft', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    (api.get as any).mockResolvedValue({
      data: [{ Id: 'cat-1', Name: 'Elektronik' }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it('restores saved draft after refresh, shows Draft dipulihkan badge, and clears on Hapus draft', async () => {
    window.localStorage.setItem(
      CREATE_REPORT_DRAFT_KEY,
      JSON.stringify({
        Title: 'Dompet Kulit Coklat',
        Type: 'LOST',
        CategoryId: 'cat-1',
        Brand: 'Eiger',
        Color: 'Coklat',
        Description: 'Tertinggal di meja perpustakaan lantai dua.',
        Location: 'Perpustakaan Lt. 2',
        EventAt: '2026-12-10T09:00',
      })
    );

    render(
      <MemoryRouter initialEntries={['/reports/create']}>
        <CreateReport />
      </MemoryRouter>
    );

    expect(screen.getByText('Draft dipulihkan')).toBeTruthy();
    expect(screen.getByDisplayValue('Dompet Kulit Coklat')).toBeTruthy();
    expect(screen.getByDisplayValue('Perpustakaan Lt. 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Hapus draft/i }));

    expect(screen.queryByText('Draft dipulihkan')).toBeNull();
    expect(window.localStorage.getItem(CREATE_REPORT_DRAFT_KEY)).toBeNull();
    expect(screen.queryByDisplayValue('Dompet Kulit Coklat')).toBeNull();
  });

  it('autosaves typed text fields to localStorage after debounce and clears draft on submit', async () => {
    (api.post as any).mockResolvedValue({ data: { Id: 'rep-new-1' } });

    const { container } = render(
      <MemoryRouter initialEntries={['/reports/create']}>
        <CreateReport />
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/categories'));

    const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
    const locationInput = container.querySelector('input[name="Location"]') as HTMLInputElement;
    const descTextarea = container.querySelector('textarea[name="Description"]') as HTMLTextAreaElement;

    fireEvent.change(titleInput, {
      target: { name: 'Title', value: 'Laptop ASUS Zenbook' },
    });
    fireEvent.change(locationInput, {
      target: { name: 'Location', value: 'Gedung A210' },
    });
    fireEvent.change(descTextarea, {
      target: { name: 'Description', value: 'Laptop warna hitam dengan stiker di sudut kanan.' },
    });

    const catSelect = container.querySelector('select[name="CategoryId"]') as HTMLSelectElement;
    fireEvent.change(catSelect, { target: { name: 'CategoryId', value: 'cat-1' } });

    const dateInput = container.querySelector('input[name="EventAt"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { name: 'EventAt', value: '2026-12-10T10:30' } });

    // Wait for 400ms debounce to persist draft
    await waitFor(
      () => {
        const stored = window.localStorage.getItem(CREATE_REPORT_DRAFT_KEY);
        expect(stored).toContain('Laptop ASUS Zenbook');
      },
      { timeout: 1500 }
    );

    const formEl = container.querySelector('form')!;
    fireEvent.submit(formEl);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem(CREATE_REPORT_DRAFT_KEY)).toBeNull();
  });

  it('prevents duplicate POST requests when form submit is fired rapidly twice (useRef lock)', async () => {
    let resolvePost!: (v: any) => void;
    (api.post as any).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        })
    );

    const { container } = render(
      <MemoryRouter initialEntries={['/reports/create']}>
        <CreateReport />
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/categories'));

    const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
    const locationInput = container.querySelector('input[name="Location"]') as HTMLInputElement;
    const descTextarea = container.querySelector('textarea[name="Description"]') as HTMLTextAreaElement;

    fireEvent.change(titleInput, {
      target: { name: 'Title', value: 'Kunci Motor' },
    });
    fireEvent.change(locationInput, {
      target: { name: 'Location', value: 'Parkiran' },
    });
    fireEvent.change(descTextarea, {
      target: { name: 'Description', value: 'Kunci motor Honda warna hitam gantungan biru.' },
    });

    const formEl = container.querySelector('form')!;
    // Simulate rapid double submit synchronously before React re-renders disabled state
    fireEvent.submit(formEl);
    fireEvent.submit(formEl);
    fireEvent.submit(formEl);

    expect(api.post).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvePost({ data: { Id: 'rep-1' } });
    });
  });

  it('triggers beforeunload warning when user has unsaved form input', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/reports/create']}>
        <CreateReport />
      </MemoryRouter>
    );

    const titleInput = container.querySelector('input[name="Title"]') as HTMLInputElement;
    fireEvent.change(titleInput, {
      target: { name: 'Title', value: 'Tumbler Putih' },
    });

    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });
});
