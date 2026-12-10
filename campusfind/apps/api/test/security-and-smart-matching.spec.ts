import {
  detectImageMimeFromBuffer,
  isValidUploadedImageBuffer,
} from '../src/utils/imageSignature';
import { validateUploadedImages } from '../src/middleware/upload.middleware';
import {
  createRateLimiter,
  resetRateLimitStores,
} from '../src/middleware/rateLimit.middleware';
import { rankSimilarReports, scoreReportMatch } from '../src/utils/smartMatching';
import { reportService } from '../src/services/report.service';
import { prisma } from '../src/utils/prisma';
import { ConflictError } from '../src/utils/errors';
import { ReportType } from '@campusfind/shared';

jest.mock('../src/utils/prisma', () => ({
  prisma: {
    category: { findFirst: jest.fn() },
    report: { findFirst: jest.fn(), create: jest.fn() },
  },
}));

const JPEG_BUF = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG_BUF = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const WEBP_BUF = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

describe('1. Magic Bytes Image Validation', () => {
  it('detects valid JPEG, PNG, and WebP signatures accurately', () => {
    expect(detectImageMimeFromBuffer(JPEG_BUF)).toBe('image/jpeg');
    expect(detectImageMimeFromBuffer(PNG_BUF)).toBe('image/png');
    expect(detectImageMimeFromBuffer(WEBP_BUF)).toBe('image/webp');
  });

  it('rejects spoofed .exe, .html, plain text, and empty buffers', () => {
    const exeSpoof = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    const htmlSpoof = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    const txtSpoof = Buffer.from('just some plain text pretending to be jpg', 'utf8');

    expect(isValidUploadedImageBuffer(exeSpoof, 'image/jpeg').valid).toBe(false);
    expect(isValidUploadedImageBuffer(htmlSpoof, 'image/png').valid).toBe(false);
    expect(isValidUploadedImageBuffer(txtSpoof, 'image/webp').valid).toBe(false);
    expect(isValidUploadedImageBuffer(Buffer.alloc(0), 'image/jpeg').valid).toBe(false);
  });

  it('rejects valid binary image when declared MIME does not match actual signature', () => {
    const res = isValidUploadedImageBuffer(PNG_BUF, 'image/jpeg');
    expect(res.valid).toBe(false);
    expect(res.detectedMime).toBe('image/png');
  });

  it('validateUploadedImages middleware blocks spoofed files with HTTP 400 and allows real images', () => {
    const next = jest.fn();
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    validateUploadedImages(
      {
        files: [
          { originalname: 'virus.jpg', mimetype: 'image/jpeg', buffer: Buffer.from('MZ-fake-exe-payload') },
        ],
      } as any,
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();

    const next2 = jest.fn();
    const res2: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    validateUploadedImages(
      {
        files: [{ originalname: 'valid.png', mimetype: 'image/png', buffer: PNG_BUF }],
      } as any,
      res2,
      next2
    );

    expect(next2).toHaveBeenCalledTimes(1);
    expect(res2.status).not.toHaveBeenCalled();
  });
});

describe('2. Anti-Spam Rate Limiter & Duplicate Report Detection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetRateLimitStores();
  });

  it('enforces max requests per window per user and returns HTTP 429 with Retry-After', () => {
    const limiter = createRateLimiter({
      keyPrefix: 'test-create-report',
      windowMs: 60_000,
      max: 2,
      keyByUser: true,
      enforceInTest: true,
      message: 'Terlalu sering mengirim laporan.',
    });

    const makeReq = (userId: string) =>
      ({ user: { Id: userId }, headers: {}, ip: '127.0.0.1' } as any);
    const makeRes = () => {
      const headers: Record<string, string> = {};
      return {
        headers,
        setHeader: jest.fn((k: string, v: string) => {
          headers[k] = v;
        }),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
    };

    const next = jest.fn();
    limiter(makeReq('u-1'), makeRes(), next);
    limiter(makeReq('u-1'), makeRes(), next);
    expect(next).toHaveBeenCalledTimes(2);

    // 3rd request from same user is blocked
    const blockedRes = makeRes();
    limiter(makeReq('u-1'), blockedRes, next);
    expect(blockedRes.status).toHaveBeenCalledWith(429);
    expect(blockedRes.headers['Retry-After']).toBeDefined();
    expect(blockedRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ Message: 'Terlalu sering mengirim laporan.' })
    );

    // Separate user is NOT blocked
    limiter(makeReq('u-2'), makeRes(), next);
    expect(next).toHaveBeenCalledTimes(3);
  });

  it('blocks duplicate report with identical user + type + title + location within 5 minutes (HTTP 409)', async () => {
    (prisma.category.findFirst as jest.Mock).mockResolvedValue({
      Id: 'cat-1',
      Name: 'Elektronik',
      IsActive: true,
    });
    (prisma.report.findFirst as jest.Mock).mockResolvedValue({ Id: 'rep-existing' });

    await expect(
      reportService.createReport('u-1', {
        Title: 'Laptop ASUS Zenbook',
        Description: 'Tertinggal di meja pojok perpustakaan lantai 2.',
        Location: 'Perpustakaan Lt. 2',
        Type: ReportType.LOST,
        CategoryId: 'cat-1',
        EventAt: new Date().toISOString(),
      })
    ).rejects.toThrow(ConflictError);

    expect(prisma.report.create).not.toHaveBeenCalled();
  });
});

describe('3. Smart Matching (Similar Reports Scoring)', () => {
  const sourceLost = {
    Id: 'lost-1',
    Type: 'LOST',
    CategoryId: 'cat-elec',
    Title: 'Laptop ASUS Zenbook Hitam',
    Description: 'Laptop ASUS Zenbook warna hitam ada stiker kucing di tutup belakang.',
    Brand: 'ASUS',
    Color: 'Hitam',
    Location: 'Perpustakaan Lt. 2',
    EventAt: new Date('2026-12-08T10:00:00.000Z'),
  };

  it('ranks strong multi-signal match (category + brand + color + keyword + location) first with reasons', () => {
    const candidates = [
      {
        Id: 'found-weak',
        Type: 'FOUND',
        CategoryId: 'cat-elec',
        Title: 'Charger HP Putih',
        Description: 'Charger standar ditemukan di kantin.',
        Brand: 'Samsung',
        Color: 'Putih',
        Location: 'Kantin Utama',
        EventAt: new Date('2026-11-01T10:00:00.000Z'),
      },
      {
        Id: 'found-best',
        Type: 'FOUND',
        CategoryId: 'cat-elec',
        Title: 'Ditemukan Laptop ASUS Zenbook',
        Description: 'Laptop hitam dengan stiker kucing ditemukan di meja baca.',
        Brand: 'ASUS',
        Color: 'Hitam',
        Location: 'Perpustakaan Lantai 2',
        EventAt: new Date('2026-12-09T09:00:00.000Z'),
      },
      {
        Id: 'found-cross-cat',
        Type: 'FOUND',
        CategoryId: 'cat-other',
        Title: 'Laptop ASUS Hitam di Perpustakaan',
        Description: 'Ditemukan di ruang baca.',
        Brand: 'ASUS',
        Color: 'Hitam',
        Location: 'Perpustakaan',
        EventAt: new Date('2026-12-08T14:00:00.000Z'),
      },
      {
        Id: 'found-unrelated',
        Type: 'FOUND',
        CategoryId: 'cat-bag',
        Title: 'Payung Lipat Biru',
        Description: 'Payung tertinggal di parkiran motor.',
        Brand: null,
        Color: 'Biru',
        Location: 'Parkiran Belakang',
        EventAt: new Date('2026-12-08T12:00:00.000Z'),
      },
    ];

    const ranked = rankSimilarReports(sourceLost, candidates, 4);

    // Unrelated report (score 0) is filtered out
    expect(ranked.map((r) => r.report.Id)).toEqual(['found-best', 'found-cross-cat', 'found-weak']);
    expect(ranked[0].MatchScore).toBeGreaterThan(ranked[1].MatchScore);
    expect(ranked[1].MatchScore).toBeGreaterThan(ranked[2].MatchScore);
    expect(ranked[0].MatchReasons).toEqual(
      expect.arrayContaining(['Kategori sama', 'Merek cocok', 'Warna sama', 'Lokasi berdekatan'])
    );
  });

  it('returns zero score for completely unrelated items', () => {
    const result = scoreReportMatch(sourceLost, {
      Id: 'other-1',
      Type: 'FOUND',
      CategoryId: 'cat-keys',
      Title: 'Kunci Motor Vario',
      Description: 'Ditemukan di masjid kampus.',
      Brand: 'Honda',
      Color: 'Silver',
      Location: 'Masjid',
      EventAt: new Date('2026-12-08T10:00:00.000Z'),
    });
    expect(result.score).toBe(0);
    expect(result.reasons).toHaveLength(0);
  });
});
