import { describe, it, expect } from 'vitest';
import { isValidImageSize, isValidImageType, validateImageFile } from './fileValidation';
import { filterReports } from './filterValidation';

describe('P11 edge cases: image validation (20 cases)', () => {
  it.each([
    ['image/jpeg'], ['image/png'], ['image/webp'], ['IMAGE/JPEG'], ['application/pdf'],
  ])('recognizes supported and unsupported MIME type exactly: %s', (type) => {
    expect(isValidImageType(type)).toBe(['image/jpeg', 'image/png', 'image/webp'].includes(type));
  });

  it.each([
    [0, true], [1, true], [1024, true], [5 * 1024 * 1024, true], [5 * 1024 * 1024 + 1, false],
  ])('checks image size boundary %i', (size, expected) => {
    expect(isValidImageSize(size)).toBe(expected);
  });

  it.each([
    ['a.jpg', 'image/jpeg', 0], ['b.png', 'image/png', 1], ['c.webp', 'image/webp', 5 * 1024 * 1024],
    ['d.jpg', 'image/jpeg', 1024], ['e.png', 'image/png', 2 * 1024 * 1024],
  ])('accepts valid image file %s', (name, type, size) => {
    expect(validateImageFile({ name, type, size })).toEqual({ valid: true });
  });

  it.each([
    ['a.pdf', 'application/pdf', 10], ['b.svg', 'image/svg+xml', 10],
    ['c.gif', 'image/gif', 10], ['d.txt', 'text/plain', 10], ['e.exe', 'application/octet-stream', 10],
  ])('rejects unsupported image type %s', (name, type, size) => {
    const result = validateImageFile({ name, type, size });
    expect(result.valid).toBe(false);
    expect(result.error).toContain(name);
    expect(result.error).toContain('tidak didukung');
  });
});

describe('P11 edge cases: report filtering (20 cases)', () => {
  const records = [
    { Id: '1', Title: 'Laptop ASUS Zenbook', Type: 'LOST', CategoryId: 'electronics' },
    { Id: '2', Title: 'Dompet Kulit Coklat', Type: 'FOUND', CategoryId: 'accessories' },
    { Id: '3', Title: 'Botol Minum Biru', Type: 'FOUND', CategoryId: 'accessories' },
    { Id: '4', Title: 'Kunci Motor Honda', Type: 'LOST', CategoryId: 'vehicles' },
  ];

  it.each([
    ['', '', '', ['1', '2', '3', '4']],
    ['laptop', '', '', ['1']],
    ['LAPTOP', '', '', ['1']],
    ['asus', '', '', ['1']],
    ['DOMPET', '', '', ['2']],
    ['botol', '', '', ['3']],
    ['motor', '', '', ['4']],
    ['tidak ada', '', '', []],
    ['', 'LOST', '', ['1', '4']],
    ['', 'FOUND', '', ['2', '3']],
    ['', 'UNKNOWN', '', []],
    ['', '', 'electronics', ['1']],
    ['', '', 'accessories', ['2', '3']],
    ['', '', 'vehicles', ['4']],
    ['', '', 'missing', []],
    ['laptop', 'LOST', 'electronics', ['1']],
    ['DOMPET', 'FOUND', 'accessories', ['2']],
    ['botol', 'LOST', 'accessories', []],
    ['motor', 'FOUND', 'vehicles', []],
    ['ASUS', 'LOST', 'electronics', ['1']],
  ])('filters reports by keyword/type/category: %p / %p / %p', (keyword, type, category, expectedIds) => {
    const result = filterReports(records, keyword, type, category);
    expect(result.map((item) => item.Id)).toEqual(expectedIds);
  });
});

describe('P11 edge cases: additional image validation (4 cases)', () => {
  it.each([
    [{ type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 }, 'Ukuran file'],
    [{ type: 'image/png', size: 6 * 1024 * 1024 }, 'Ukuran file'],
    [{ type: 'image/gif', size: 100 }, 'Format file'],
    [{ type: 'application/pdf', size: 100 }, 'Format file'],
  ])('returns the appropriate validation message for invalid file metadata', (file, expectedMessage) => {
    const result = validateImageFile(file);
    expect(result.valid).toBe(false);
    expect(result.error).toContain(expectedMessage);
  });
});
