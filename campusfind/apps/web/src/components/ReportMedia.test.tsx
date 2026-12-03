import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ReportMedia from './ReportMedia';
import { resolveItemIllustration } from '../utils/itemIllustration';

describe('resolveItemIllustration', () => {
  it.each([
    {
      name: 'smartphone / HP',
      input: { title: 'HP Samsung Galaxy S24 Hilang', categoryName: 'Elektronik' },
      expectedKey: 'smartphone',
    },
    {
      name: 'laptop',
      input: { title: 'Kehilangan Laptop Asus', categoryName: 'Elektronik' },
      expectedKey: 'laptop',
    },
    {
      name: 'flashdisk in Elektronik category (real DB item)',
      input: { title: 'Flasdisk SanDisk 32GB', categoryName: 'Elektronik' },
      expectedKey: 'flashdrive',
    },
    {
      name: 'tas / backpack',
      input: { title: 'Tas Ransel Hitam Tertinggal', categoryName: 'Aksesori' },
      expectedKey: 'bag',
    },
    {
      name: 'dompet (real DB item)',
      input: { title: 'Menemukan Dompet Hitam', categoryName: 'Dompet' },
      expectedKey: 'wallet',
    },
    {
      name: 'kunci motor (real DB item)',
      input: { title: 'Kunci Motor Hilang', categoryName: 'Kunci' },
      expectedKey: 'keys',
    },
    {
      name: 'KTM dokumen without false-matching "atas" as "tas" (real DB item)',
      input: { title: 'KTM atas nama Budi', categoryName: 'Dokumen' },
      expectedKey: 'document',
    },
    {
      name: 'buku catatan (real DB item)',
      input: { title: 'Buku Catatan RPL', categoryName: 'Buku dan Alat Tulis' },
      expectedKey: 'notebook',
    },
    {
      name: 'pakaian category',
      input: { title: 'Jaket Almamater Kampus', categoryName: 'Pakaian' },
      expectedKey: 'clothing',
    },
    {
      name: 'aksesori category fallback',
      input: { title: 'Barang Pribadi Kecil', categoryName: 'Aksesori' },
      expectedKey: 'accessories',
    },
    {
      name: 'elektronik category fallback',
      input: { title: 'Adaptor Daya Hitam', categoryName: 'Elektronik' },
      expectedKey: 'electronics',
    },
    {
      name: 'lainnya category fallback',
      input: { title: 'Tumbler Hijau', categoryName: 'Lainnya' },
      expectedKey: 'other',
    },
  ])('maps $name to "$expectedKey" illustration', ({ input, expectedKey }) => {
    const result = resolveItemIllustration(input);
    expect(result.key).toBe(expectedKey);
    expect(result.src).toBeTruthy();
    expect(result.label).toMatch(/^Ilustrasi/i);
  });
});

describe('ReportMedia component', () => {
  afterEach(() => {
    cleanup();
  });

  it('prioritizes real uploaded photo when imageUrl is present and does not render Ilustrasi label', () => {
    render(
      <ReportMedia
        imageUrl="https://cdn.example.com/photos/zenbook.jpg"
        title="ASUS Zenbook DUO (UX8407AA)"
        categoryName="Elektronik"
        variant="card"
      />
    );

    const img = screen.getByRole('img', { name: 'ASUS Zenbook DUO (UX8407AA)' });
    expect(img.getAttribute('src')).toBe('https://cdn.example.com/photos/zenbook.jpg');
    expect(img.getAttribute('data-media-kind')).toBe('photo');
    expect(screen.queryByText(/Ilustrasi/i)).toBeNull();
  });

  it('renders matching illustration with clear "Ilustrasi" label when report has no photo', () => {
    render(
      <ReportMedia
        imageUrl={null}
        title="Menemukan Dompet Hitam"
        categoryName="Dompet"
        variant="card"
      />
    );

    const img = screen.getByRole('img', { name: /Ilustrasi Dompet — Menemukan Dompet Hitam/i });
    expect(img.getAttribute('data-media-kind')).toBe('illustration');
    expect(img.getAttribute('data-illustration-key')).toBe('wallet');
    expect(screen.getByText('Ilustrasi')).toBeTruthy();
  });

  it('renders explicit "Ilustrasi · Bukan foto asli" badge on detail variant', () => {
    render(
      <ReportMedia
        imageUrl=""
        title="Kunci Motor Hilang"
        categoryName="Kunci"
        variant="detail"
      />
    );

    const img = screen.getByRole('img', { name: /Ilustrasi Kunci — Kunci Motor Hilang/i });
    expect(img.getAttribute('data-illustration-key')).toBe('keys');
    expect(screen.getByText('Ilustrasi · Bukan foto asli')).toBeTruthy();
  });
});
