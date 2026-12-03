import { updateReport } from '../src/controllers/me.controller';
import { errorHandler } from '../src/middleware/error.middleware';
import { prisma } from '../src/utils/prisma';
import { storageService } from '../src/services/storage.service';
import { ReportStatus, ReportType } from '@campusfind/shared';

jest.mock('../src/utils/prisma', () => {
  const mockPrisma: any = {
    report: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    reportImage: {
      deleteMany: jest.fn(),
      update: jest.fn(),
    },
  };
  mockPrisma.$transaction = jest.fn(async (cb: any) => cb(mockPrisma));
  return { prisma: mockPrisma };
});

jest.mock('../src/services/storage.service', () => ({
  storageService: {
    uploadReportImages: jest.fn(),
    deleteReportImages: jest.fn(),
    getImageUrl: jest.fn(),
  },
}));

const createResponseMock = () => {
  const res: any = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

const baseReport = {
  Id: 'rep-1',
  Type: ReportType.LOST,
  Status: ReportStatus.OPEN,
  Title: 'Dompet Hitam',
  CategoryId: 'cat-1',
  Brand: 'Eiger',
  Color: 'Hitam',
  Description: 'Hilang di sekitar perpustakaan kampus.',
  Location: 'Perpustakaan',
  EventAt: new Date('2026-11-10T08:00:00.000Z'),
  CreatedAt: new Date('2026-11-10T09:00:00.000Z'),
  UpdatedAt: new Date('2026-11-10T09:00:00.000Z'),
  ReporterId: 'user-1',
  Category: { Id: 'cat-1', Name: 'Dokumen' },
  Reporter: { Id: 'user-1', Name: 'Budi Santoso' },
  Images: [
    {
      Id: 'img-old-1',
      FileName: 'old-photo.jpg',
      FilePath: 'reports/old-photo.jpg',
      MimeType: 'image/jpeg',
      SortOrder: 0,
      CreatedAt: new Date('2026-11-10T09:00:00.000Z'),
    },
  ],
};

const makeMulterFile = (name: string, mimetype = 'image/jpeg') => ({
  originalname: name,
  mimetype,
  buffer: Buffer.from(`mock-${name}`),
  size: 1024,
});

describe('updateReport — Edit Report Photo Upload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(async (cb: any) => cb(prisma));
    (storageService.getImageUrl as jest.Mock).mockImplementation(
      async (img: any) => `https://storage.example/campusfind-report-images/${img.FileName}`
    );
  });

  it('appends new photos, preserves existing photos, and assigns sequential SortOrder', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue([
      { FileName: 'new-1.jpg', FilePath: 'reports/new-1.jpg', MimeType: 'image/jpeg' },
      { FileName: 'new-2.png', FilePath: 'reports/new-2.png', MimeType: 'image/png' },
    ]);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Title: 'Dompet Hitam Updated',
      Images: [
        ...baseReport.Images,
        {
          Id: 'img-new-1',
          FileName: 'new-1.jpg',
          FilePath: 'reports/new-1.jpg',
          MimeType: 'image/jpeg',
          SortOrder: 1,
          CreatedAt: new Date('2026-11-11T10:00:00.000Z'),
        },
        {
          Id: 'img-new-2',
          FileName: 'new-2.png',
          FilePath: 'reports/new-2.png',
          MimeType: 'image/png',
          SortOrder: 2,
          CreatedAt: new Date('2026-11-11T10:00:01.000Z'),
        },
      ],
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Title: 'Dompet Hitam Updated' },
      files: [makeMulterFile('a.jpg'), makeMulterFile('b.png', 'image/png')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(storageService.uploadReportImages).toHaveBeenCalledTimes(1);
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { Id: 'rep-1' },
        data: expect.objectContaining({
          Title: 'Dompet Hitam Updated',
          Images: {
            create: [
              {
                FileName: 'new-1.jpg',
                FilePath: 'reports/new-1.jpg',
                MimeType: 'image/jpeg',
                SortOrder: 1,
              },
              {
                FileName: 'new-2.png',
                FilePath: 'reports/new-2.png',
                MimeType: 'image/png',
                SortOrder: 2,
              },
            ],
          },
        }),
      })
    );
    expect(storageService.deleteReportImages).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'rep-1',
        Title: 'Dompet Hitam Updated',
        Images: expect.arrayContaining([
          expect.objectContaining({ Id: 'img-old-1', SortOrder: 0 }),
          expect.objectContaining({ Id: 'img-new-1', SortOrder: 1 }),
          expect.objectContaining({ Id: 'img-new-2', SortOrder: 2 }),
        ]),
      })
    );
  });

  it('supports JSON text-only updates without touching storage', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Location: 'Gedung B',
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Location: 'Gedung B' },
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(storageService.uploadReportImages).not.toHaveBeenCalled();
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ Images: expect.anything() }),
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ Id: 'rep-1', Location: 'Gedung B' })
    );
  });

  it('rejects when existing images + new files exceed max 3 without uploading to storage', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      ...baseReport,
      Images: [
        baseReport.Images[0],
        { ...baseReport.Images[0], Id: 'img-old-2', SortOrder: 1 },
      ],
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Title: 'Dompet Hitam' },
      files: [makeMulterFile('extra1.jpg'), makeMulterFile('extra2.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ Message: 'Maksimal 3 foto per laporan.' });
    expect(storageService.uploadReportImages).not.toHaveBeenCalled();
    expect(prisma.report.update).not.toHaveBeenCalled();
  });

  it('rejects non-owner with 403 and does not upload files', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);

    const req: any = {
      user: { Id: 'other-user', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Title: 'Coba Ubah' },
      files: [makeMulterFile('photo.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(storageService.uploadReportImages).not.toHaveBeenCalled();
    expect(prisma.report.update).not.toHaveBeenCalled();
  });

  it.each([ReportStatus.RETURNED, ReportStatus.REJECTED, ReportStatus.CLAIMED])(
    'rejects editing report with non-editable status %s without uploading',
    async (status) => {
      (prisma.report.findUnique as jest.Mock).mockResolvedValue({
        ...baseReport,
        Status: status,
      });

      const req: any = {
        user: { Id: 'user-1', Role: 'STUDENT' },
        params: { id: 'rep-1' },
        body: { Title: 'Coba Ubah' },
        files: [makeMulterFile('photo.jpg')],
      };
      const res = createResponseMock();
      const next = jest.fn();

      await updateReport(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(storageService.uploadReportImages).not.toHaveBeenCalled();
      expect(prisma.report.update).not.toHaveBeenCalled();
    }
  );

  it('returns 404 when report is not found', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(null);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'missing' },
      body: { Title: 'Test' },
      files: [makeMulterFile('photo.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(storageService.uploadReportImages).not.toHaveBeenCalled();
  });

  it('forwards storage upload failure to next(err) without modifying DB or deleting old photos', async () => {
    const uploadErr = new Error('Supabase upload timeout');
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockRejectedValue(uploadErr);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Title: 'Dompet' },
      files: [makeMulterFile('photo.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).toHaveBeenCalledWith(uploadErr);
    expect(prisma.report.update).not.toHaveBeenCalled();
    expect(storageService.deleteReportImages).not.toHaveBeenCalled();
  });

  it('cleans up ONLY newly uploaded storage objects if DB update fails', async () => {
    const uploaded = [
      { FileName: 'orphan-1.jpg', FilePath: 'reports/orphan-1.jpg', MimeType: 'image/jpeg' },
    ];
    const dbErr = new Error('Database write failed');
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue(uploaded);
    (prisma.report.update as jest.Mock).mockRejectedValue(dbErr);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: { Title: 'Dompet' },
      files: [makeMulterFile('orphan-1.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(storageService.deleteReportImages).toHaveBeenCalledTimes(1);
    expect(storageService.deleteReportImages).toHaveBeenCalledWith(uploaded);
    expect(next).toHaveBeenCalledWith(dbErr);
  });

  it('errorHandler maps Multer file size and count errors to HTTP 400', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const resSize = createResponseMock();
    errorHandler(
      { name: 'MulterError', code: 'LIMIT_FILE_SIZE', message: 'File too large' },
      {} as any,
      resSize,
      jest.fn()
    );
    expect(resSize.status).toHaveBeenCalledWith(400);
    expect(resSize.json).toHaveBeenCalledWith({
      Message: 'Ukuran file melebihi batas maksimal 5 MB.',
    });

    const resCount = createResponseMock();
    errorHandler(
      { name: 'MulterError', code: 'LIMIT_UNEXPECTED_FILE', message: 'Unexpected field' },
      {} as any,
      resCount,
      jest.fn()
    );
    expect(resCount.status).toHaveBeenCalledWith(400);
    expect(resCount.json).toHaveBeenCalledWith({
      Message: 'Maksimal 3 foto per laporan.',
    });

    consoleSpy.mockRestore();
  });

  it('clears Brand to empty string while keeping other fields, preserving old photos, and appending a new photo', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue([
      { FileName: 'brand-cleared.jpg', FilePath: 'reports/brand-cleared.jpg', MimeType: 'image/jpeg' },
    ]);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Brand: '',
      Location: 'Gedung C',
      Images: [
        ...baseReport.Images,
        {
          Id: 'img-new-brand',
          FileName: 'brand-cleared.jpg',
          FilePath: 'reports/brand-cleared.jpg',
          MimeType: 'image/jpeg',
          SortOrder: 1,
          CreatedAt: new Date('2026-11-12T10:00:00.000Z'),
        },
      ],
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        CategoryId: 'cat-1',
        Brand: '',
        Color: 'Hitam',
        Description: 'Hilang di sekitar perpustakaan kampus.',
        Location: 'Gedung C',
      },
      files: [makeMulterFile('brand-cleared.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { Id: 'rep-1' },
        data: expect.objectContaining({
          Title: 'Dompet Hitam',
          CategoryId: 'cat-1',
          Brand: '',
          Color: 'Hitam',
          Location: 'Gedung C',
          Images: {
            create: [
              {
                FileName: 'brand-cleared.jpg',
                FilePath: 'reports/brand-cleared.jpg',
                MimeType: 'image/jpeg',
                SortOrder: 1,
              },
            ],
          },
        }),
      })
    );
    expect(storageService.deleteReportImages).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'rep-1',
        Location: 'Gedung C',
        Images: expect.arrayContaining([
          expect.objectContaining({ Id: 'img-old-1', SortOrder: 0 }),
          expect.objectContaining({ Id: 'img-new-brand', SortOrder: 1 }),
        ]),
      })
    );
  });

  it('clears Color to empty string while keeping other fields, preserving old photos, and appending a new photo', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue([
      { FileName: 'color-cleared.png', FilePath: 'reports/color-cleared.png', MimeType: 'image/png' },
    ]);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Color: '',
      Title: 'Dompet Baru',
      Images: [
        ...baseReport.Images,
        {
          Id: 'img-new-color',
          FileName: 'color-cleared.png',
          FilePath: 'reports/color-cleared.png',
          MimeType: 'image/png',
          SortOrder: 1,
          CreatedAt: new Date('2026-11-12T10:05:00.000Z'),
        },
      ],
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Baru',
        CategoryId: 'cat-1',
        Brand: 'Eiger',
        Color: '',
        Description: 'Hilang di sekitar perpustakaan kampus.',
        Location: 'Perpustakaan',
      },
      files: [makeMulterFile('color-cleared.png', 'image/png')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { Id: 'rep-1' },
        data: expect.objectContaining({
          Title: 'Dompet Baru',
          Brand: 'Eiger',
          Color: '',
          Location: 'Perpustakaan',
          Images: {
            create: [
              {
                FileName: 'color-cleared.png',
                FilePath: 'reports/color-cleared.png',
                MimeType: 'image/png',
                SortOrder: 1,
              },
            ],
          },
        }),
      })
    );
    expect(storageService.deleteReportImages).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'rep-1',
        Title: 'Dompet Baru',
        Images: expect.arrayContaining([
          expect.objectContaining({ Id: 'img-old-1', SortOrder: 0 }),
          expect.objectContaining({ Id: 'img-new-color', SortOrder: 1 }),
        ]),
      })
    );
  });

  it('deletes a marked saved photo in DB transaction, re-indexes SortOrder, keeps unmarked photo, and deletes storage AFTER commit', async () => {
    const reportWithTwoImages = {
      ...baseReport,
      Images: [
        {
          Id: 'img-old-1',
          FileName: 'old-1.jpg',
          FilePath: 'reports/old-1.jpg',
          MimeType: 'image/jpeg',
          SortOrder: 0,
          CreatedAt: new Date('2026-11-10T09:00:00.000Z'),
        },
        {
          Id: 'img-old-2',
          FileName: 'old-2.jpg',
          FilePath: 'reports/old-2.jpg',
          MimeType: 'image/jpeg',
          SortOrder: 1,
          CreatedAt: new Date('2026-11-10T09:01:00.000Z'),
        },
      ],
    };

    const callOrder: string[] = [];
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(reportWithTwoImages);
    (prisma.reportImage.deleteMany as jest.Mock).mockImplementation(async () => {
      callOrder.push('db.deleteMany');
      return { count: 1 };
    });
    (prisma.reportImage.update as jest.Mock).mockImplementation(async () => {
      callOrder.push('db.reindexSortOrder');
      return {};
    });
    (prisma.report.update as jest.Mock).mockImplementation(async () => {
      callOrder.push('db.reportUpdate');
      return {
        ...baseReport,
        Images: [{ ...reportWithTwoImages.Images[1], SortOrder: 0 }],
      };
    });
    (storageService.deleteReportImages as jest.Mock).mockImplementation(async () => {
      callOrder.push('storage.deleteRemoved');
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        RemoveImageIds: ['img-old-1'],
        // Frontend spoofed FilePath must be ignored
        FilePath: 'reports/evil-other-file.jpg',
      },
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(prisma.reportImage.deleteMany).toHaveBeenCalledWith({
      where: { Id: { in: ['img-old-1'] }, ReportId: 'rep-1' },
    });
    expect(prisma.reportImage.update).toHaveBeenCalledWith({
      where: { Id: 'img-old-2' },
      data: { SortOrder: 0 },
    });
    expect(storageService.deleteReportImages).toHaveBeenCalledWith([
      expect.objectContaining({ Id: 'img-old-1', FilePath: 'reports/old-1.jpg' }),
    ]);
    expect(callOrder).toEqual([
      'db.deleteMany',
      'db.reindexSortOrder',
      'db.reportUpdate',
      'storage.deleteRemoved',
    ]);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Images: [expect.objectContaining({ Id: 'img-old-2', SortOrder: 0 })],
      })
    );
  });

  it('removes 1 of 3 saved photos and appends 1 new photo atomically with sequential SortOrder (0, 1, 2)', async () => {
    const reportWithThreeImages = {
      ...baseReport,
      Images: [
        { Id: 'img-1', FileName: 'a.jpg', FilePath: 'reports/a.jpg', MimeType: 'image/jpeg', SortOrder: 0, CreatedAt: new Date() },
        { Id: 'img-2', FileName: 'b.jpg', FilePath: 'reports/b.jpg', MimeType: 'image/jpeg', SortOrder: 1, CreatedAt: new Date() },
        { Id: 'img-3', FileName: 'c.jpg', FilePath: 'reports/c.jpg', MimeType: 'image/jpeg', SortOrder: 2, CreatedAt: new Date() },
      ],
    };

    (prisma.report.findUnique as jest.Mock).mockResolvedValue(reportWithThreeImages);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue([
      { FileName: 'd.png', FilePath: 'reports/d.png', MimeType: 'image/png' },
    ]);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Images: [
        { ...reportWithThreeImages.Images[0], SortOrder: 0 },
        { ...reportWithThreeImages.Images[2], SortOrder: 1 },
        { Id: 'img-4', FileName: 'd.png', FilePath: 'reports/d.png', MimeType: 'image/png', SortOrder: 2, CreatedAt: new Date() },
      ],
    });

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        RemoveImageIds: JSON.stringify(['img-2']),
      },
      files: [makeMulterFile('d.png', 'image/png')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(prisma.reportImage.deleteMany).toHaveBeenCalledWith({
      where: { Id: { in: ['img-2'] }, ReportId: 'rep-1' },
    });
    expect(prisma.reportImage.update).toHaveBeenCalledWith({
      where: { Id: 'img-3' },
      data: { SortOrder: 1 },
    });
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          Images: {
            create: [
              {
                FileName: 'd.png',
                FilePath: 'reports/d.png',
                MimeType: 'image/png',
                SortOrder: 2,
              },
            ],
          },
        }),
      })
    );
    expect(storageService.deleteReportImages).toHaveBeenCalledTimes(1);
    expect(storageService.deleteReportImages).toHaveBeenCalledWith([
      expect.objectContaining({ Id: 'img-2', FilePath: 'reports/b.jpg' }),
    ]);
  });

  it('rejects RemoveImageIds containing an image ID from another report without touching storage or DB', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        RemoveImageIds: ['img-from-other-report'],
      },
      files: [makeMulterFile('new.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      Message: 'ID foto tidak ditemukan pada laporan ini.',
    });
    expect(storageService.uploadReportImages).not.toHaveBeenCalled();
    expect(storageService.deleteReportImages).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate IDs in RemoveImageIds with HTTP 400', async () => {
    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        RemoveImageIds: ['img-old-1', 'img-old-1'],
      },
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      Message: 'Daftar ID foto yang akan dihapus mengandung duplikat.',
    });
    expect(prisma.report.findUnique).not.toHaveBeenCalled();
  });

  it('keeps old photos intact and cleans up only newly uploaded photos if DB transaction fails during add+remove', async () => {
    const uploaded = [
      { FileName: 'new-orphan.jpg', FilePath: 'reports/new-orphan.jpg', MimeType: 'image/jpeg' },
    ];
    const txErr = new Error('DB transaction rolled back');

    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (storageService.uploadReportImages as jest.Mock).mockResolvedValue(uploaded);
    (prisma.$transaction as jest.Mock).mockRejectedValue(txErr);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        RemoveImageIds: JSON.stringify(['img-old-1']),
      },
      files: [makeMulterFile('new-orphan.jpg')],
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(storageService.deleteReportImages).toHaveBeenCalledTimes(1);
    expect(storageService.deleteReportImages).toHaveBeenCalledWith(uploaded);
    expect(next).toHaveBeenCalledWith(txErr);
  });

  it('logs failure and keeps DB commit consistent if post-commit storage removal fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const storageErr = new Error('Supabase storage transient error');

    (prisma.report.findUnique as jest.Mock).mockResolvedValue(baseReport);
    (prisma.report.update as jest.Mock).mockResolvedValue({
      ...baseReport,
      Images: [],
    });
    (storageService.deleteReportImages as jest.Mock).mockRejectedValue(storageErr);

    const req: any = {
      user: { Id: 'user-1', Role: 'STUDENT' },
      params: { id: 'rep-1' },
      body: {
        Title: 'Dompet Hitam',
        RemoveImageIds: ['img-old-1'],
      },
    };
    const res = createResponseMock();
    const next = jest.fn();

    await updateReport(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Failed to delete removed report images from storage after DB commit'),
      expect.objectContaining({
        reportId: 'rep-1',
        imageIds: ['img-old-1'],
        filePaths: ['reports/old-photo.jpg'],
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'rep-1',
        Images: [],
      })
    );

    consoleSpy.mockRestore();
  });
});
