import React, { useRef, useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import HowToUseModal, { HowToUseRole } from './HowToUseModal';

const ControlledHarness: React.FC<{ role: HowToUseRole }> = ({ role }) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        Cara Penggunaan CampusFind
      </button>
      <HowToUseModal
        isOpen={open}
        onClose={() => setOpen(false)}
        role={role}
        triggerRef={triggerRef}
      />
    </div>
  );
};

describe('HowToUseModal Component', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders only student guide steps and does not mix admin content', () => {
    render(<HowToUseModal isOpen={true} onClose={vi.fn()} role="student" />);

    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();

    expect(screen.getByRole('heading', { name: /Cara Menggunakan CampusFind/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Buat Laporan' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tunggu Verifikasi Admin' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cari Barang' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ajukan Klaim' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pantau Status dan Pengembalian' })).toBeTruthy();

    // Must not contain admin-only steps
    expect(screen.queryByText('Moderasi Laporan')).toBeNull();
    expect(screen.queryByText('Catat Serah Terima')).toBeNull();
  });

  it('renders only admin guide steps and does not mix student content', () => {
    render(<HowToUseModal isOpen={true} onClose={vi.fn()} role="admin" />);

    expect(screen.getByRole('heading', { name: /Panduan Administrator/i })).toBeTruthy();
    expect(screen.getByText('Moderasi Laporan')).toBeTruthy();
    expect(screen.getByText('Verifikasi Klaim')).toBeTruthy();
    expect(screen.getByText('Catat Serah Terima')).toBeTruthy();

    // Must not contain student-only steps
    expect(screen.queryByText('Tunggu Verifikasi Admin')).toBeNull();
    expect(screen.queryByText('Ajukan Klaim')).toBeNull();
  });

  it('does not close when clicking modal content, and closes via X, Tutup, Escape, and backdrop while restoring focus', async () => {
    render(<ControlledHarness role="student" />);

    const trigger = screen.getByRole('button', { name: 'Cara Penggunaan CampusFind' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Open -> click inner modal content does NOT close
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(screen.getByText('Buat Laporan'));
    expect(screen.getByRole('dialog')).toBe(dialog);

    // Focus moves inside modal on open
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tutup panduan' }));
    });

    // Close via X -> returns focus to trigger
    fireEvent.click(screen.getByRole('button', { name: 'Tutup panduan' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Reopen -> close via bottom Tutup button
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Mengerti, Tutup/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Reopen -> close via Escape key
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Reopen -> close via backdrop click
    fireEvent.click(trigger);
    const backdrop = screen.getByRole('dialog').parentElement as HTMLElement;
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
