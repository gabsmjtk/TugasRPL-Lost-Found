import { searchService } from '../src/services/search.service';
import { prisma } from '../src/utils/prisma';
import { ReportStatus, ReportType } from '@campusfind/shared';

jest.mock('../src/utils/prisma', () => ({
  prisma: {
    report: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('US-03: Pencarian dan Filter Barang (SearchService)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const sampleReports = [
    {
      Id: 'rep-01',
      Title: 'Laptop Asus ROG Hitam',
      Description: 'Tertinggal di laboratorium komputer gedung C',
      Location: 'Lab Komputer C',
      Status: ReportStatus.OPEN,
      CategoryId: 'cat-elektronik',
      Type: ReportType.LOST,
      CreatedAt: new Date('2026-10-10'),
    },
    {
      Id: 'rep-02',
      Title: 'Botol Minum Tupperware Biru',
      Description: 'Ditemukan di perpustakaan lantai 2 meja pojok laptop',
      Location: 'Perpustakaan Lt 2',
      Status: ReportStatus.OPEN,
      CategoryId: 'cat-aksesoris',
      Type: ReportType.FOUND,
      CreatedAt: new Date('2026-10-11'),
    },
  ];

  describe('AC 1: Sistem dapat mengembalikan daftar barang yang judul/deskripsinya cocok dengan keyword', () => {
    it('harus memfilter laporan menggunakan query OR pada Title dan Description saat keyword diberikan', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue([sampleReports[0]]);
      (prisma.report.count as jest.Mock).mockResolvedValue(1);

      const keyword = 'Asus';
      const result = await searchService.searchReports({ keyword });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { Title: { contains: keyword, mode: 'insensitive' } },
              { Description: { contains: keyword, mode: 'insensitive' } },
              { Location: { contains: keyword, mode: 'insensitive' } },
            ],
          }),
        })
      );

      expect(result.Data).toHaveLength(1);
      expect(result.Data[0].Title).toContain('Asus');
      expect(result.Total).toBe(1);
    });

    it('harus mengembalikan daftar barang yang deskripsinya cocok dengan keyword', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue([sampleReports[1]]);
      (prisma.report.count as jest.Mock).mockResolvedValue(1);

      const keyword = 'perpustakaan';
      const result = await searchService.searchReports({ keyword });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { Title: { contains: keyword, mode: 'insensitive' } },
              { Description: { contains: keyword, mode: 'insensitive' } },
              { Location: { contains: keyword, mode: 'insensitive' } },
            ],
          }),
        })
      );
      expect(result.Data[0].Description).toContain('perpustakaan');
    });

    it('harus mengembalikan daftar barang yang lokasinya cocok dengan keyword', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue([sampleReports[0]]);
      (prisma.report.count as jest.Mock).mockResolvedValue(1);

      const keyword = 'Lab Komputer';
      const result = await searchService.searchReports({ keyword });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { Title: { contains: keyword, mode: 'insensitive' } },
              { Description: { contains: keyword, mode: 'insensitive' } },
              { Location: { contains: keyword, mode: 'insensitive' } },
            ],
          }),
        })
      );
      expect(result.Data[0].Location).toContain('Lab Komputer');
    });
  });

  describe('AC 2: Sistem dapat memfilter barang berdasarkan category atau status', () => {
    it('harus memfilter barang berdasarkan categoryId', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue([sampleReports[0]]);
      (prisma.report.count as jest.Mock).mockResolvedValue(1);

      const categoryId = 'cat-elektronik';
      const result = await searchService.searchReports({ categoryId });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            CategoryId: categoryId,
          }),
        })
      );
      expect(result.Data).toHaveLength(1);
      expect(result.Data[0].CategoryId).toBe(categoryId);
    });

    it('harus memfilter barang berdasarkan status', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue(sampleReports);
      (prisma.report.count as jest.Mock).mockResolvedValue(2);

      const status = ReportStatus.OPEN;
      const result = await searchService.searchReports({ status });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            Status: status,
          }),
        })
      );
      expect(result.Data).toHaveLength(2);
      expect(result.Data.every((r: any) => r.Status === ReportStatus.OPEN)).toBe(true);
    });

    it('harus dapat memfilter kombinasi keyword, category, dan status sekaligus', async () => {
      (prisma.report.findMany as jest.Mock).mockResolvedValue([sampleReports[0]]);
      (prisma.report.count as jest.Mock).mockResolvedValue(1);

      await searchService.searchReports({
        keyword: 'Laptop',
        categoryId: 'cat-elektronik',
        status: ReportStatus.OPEN,
      });

      expect(prisma.report.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            CategoryId: 'cat-elektronik',
            Status: ReportStatus.OPEN,
            OR: [
              { Title: { contains: 'Laptop', mode: 'insensitive' } },
              { Description: { contains: 'Laptop', mode: 'insensitive' } },
              { Location: { contains: 'Laptop', mode: 'insensitive' } },
            ],
          },
        })
      );
    });
  });

  describe('Regression: Pencarian Case-Insensitive (Issue #14)', () => {
    const laptopReport = {
      Id: 'rep-laptop',
      Title: 'Laptop ASUS',
      Description: 'Hilang di ruang baca utama',
      Location: 'Gedung Perpustakaan Lt 1',
      Status: ReportStatus.OPEN,
      CategoryId: 'cat-elektronik',
      Type: ReportType.LOST,
      CreatedAt: new Date('2026-10-12'),
    };

    const matchCondition = (value: string, filter: { contains: string; mode?: string }) => {
      if (filter.mode === 'insensitive') {
        return value.toLowerCase().includes(filter.contains.toLowerCase());
      }
      return value.includes(filter.contains);
    };

    const setupInMemorySearchMock = () => {
      const dataset = [laptopReport];
      (prisma.report.findMany as jest.Mock).mockImplementation(async ({ where }: any) => {
        return dataset.filter((item) => {
          if (where.Location && !matchCondition(item.Location, where.Location)) {
            return false;
          }
          if (where.OR) {
            return where.OR.some((cond: any) => {
              if (cond.Title) return matchCondition(item.Title, cond.Title);
              if (cond.Description) return matchCondition(item.Description, cond.Description);
              if (cond.Location) return matchCondition(item.Location, cond.Location);
              return false;
            });
          }
          return true;
        });
      });
      (prisma.report.count as jest.Mock).mockImplementation(async ({ where }: any) => {
        const matched = await (prisma.report.findMany as jest.Mock)({ where });
        return matched.length;
      });
    };

    it.each(['laptop', 'LAPTOP', 'Laptop'])(
      'pencarian "%s" harus menemukan "Laptop ASUS" dengan mode insensitive',
      async (keyword) => {
        setupInMemorySearchMock();

        const result = await searchService.searchReports({ keyword });

        expect(prisma.report.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: [
                { Title: { contains: keyword, mode: 'insensitive' } },
                { Description: { contains: keyword, mode: 'insensitive' } },
                { Location: { contains: keyword, mode: 'insensitive' } },
              ],
            }),
          })
        );
        expect(result.Data).toHaveLength(1);
        expect(result.Data[0].Title).toBe('Laptop ASUS');
        expect(result.Total).toBe(1);
      }
    );

    it('pencarian lokasi (via keyword dan filter location) tetap berfungsi secara case-insensitive', async () => {
      setupInMemorySearchMock();

      const byKeyword = await searchService.searchReports({ keyword: 'perpustakaan' });
      expect(byKeyword.Data).toHaveLength(1);
      expect(byKeyword.Data[0].Location).toBe('Gedung Perpustakaan Lt 1');

      const byLocationFilter = await searchService.searchReports({ location: 'GEDUNG PERPUSTAKAAN' });
      expect(prisma.report.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            Location: { contains: 'GEDUNG PERPUSTAKAAN', mode: 'insensitive' },
          }),
        })
      );
      expect(byLocationFilter.Data).toHaveLength(1);
      expect(byLocationFilter.Data[0].Title).toBe('Laptop ASUS');
    });

    it('pencarian kata yang tidak tersedia harus menghasilkan empty state (Data kosong & Total 0)', async () => {
      setupInMemorySearchMock();

      const result = await searchService.searchReports({ keyword: 'Kamera Canon' });

      expect(result.Data).toEqual([]);
      expect(result.Total).toBe(0);
      expect(result.TotalPages).toBe(1);
    });
  });
});
