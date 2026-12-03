import { submitClaim, cancelClaim } from '../src/controllers/me.controller';
import {
  listReports,
  getReportDetail,
  listClaims,
  getClaimDetail,
} from '../src/controllers/admin.controller';
import { adminService } from '../src/services/admin.service';
import { prisma } from '../src/utils/prisma';
import { storageService } from '../src/services/storage.service';
import { ClaimStatus, ReportStatus, ReportType, Role } from '@campusfind/shared';
import { BadRequestError } from '../src/utils/errors';

jest.mock('../src/utils/prisma', () => ({
  prisma: {
    report: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    reportImage: {
      deleteMany: jest.fn(),
    },
    claim: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    handover: {
      findFirst: jest.fn(),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn(async (ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops)),
  },
}));

jest.mock('../src/services/storage.service', () => ({
  storageService: {
    getImageUrl: jest.fn(async (img: any) => `https://storage.example/${img.FileName}`),
    deleteReportImages: jest.fn().mockResolvedValue(undefined),
  },
}));

const createRes = () => {
  const res: any = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe('Claim Resubmission & Cancellation (me.controller)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const openFoundReport = {
    Id: 'rep-found-1',
    ReporterId: 'finder-1',
    Type: ReportType.FOUND,
    Status: ReportStatus.OPEN,
    Title: 'Dompet Kulit Coklat',
  };

  it('allows resubmitting a claim after previous REJECTED or CANCELLED claims while preserving history', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(openFoundReport);
    // No PENDING, APPROVED, or COMPLETED claim exists (only REJECTED/CANCELLED exist in DB)
    (prisma.claim.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.claim.create as jest.Mock).mockResolvedValue({
      Id: 'clm-attempt-2',
      ReportId: 'rep-found-1',
      ClaimantId: 'student-1',
      ProofAnswer: 'Ada foto keluarga di slot dalam',
      OwnershipDescription: 'Dompet kulit coklat merk Eiger',
      ContactPhone: '081234567890',
      Status: ClaimStatus.PENDING,
      DecisionNote: null,
      DecidedAt: null,
      CreatedAt: new Date('2026-12-02T10:00:00.000Z'),
      UpdatedAt: new Date('2026-12-02T10:00:00.000Z'),
      Report: openFoundReport,
      Claimant: { Id: 'student-1', Name: 'Budi Santoso' },
    });

    const req: any = {
      user: { Id: 'student-1', Role: Role.STUDENT },
      params: { id: 'rep-found-1' },
      body: {
        ProofAnswer: 'Ada foto keluarga di slot dalam',
        OwnershipDescription: 'Dompet kulit coklat merk Eiger',
        ContactPhone: '081234567890',
      },
    };
    const res = createRes();
    const next = jest.fn();

    await submitClaim(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(prisma.claim.findFirst).toHaveBeenCalledWith({
      where: {
        ReportId: 'rep-found-1',
        ClaimantId: 'student-1',
        Status: { in: [ClaimStatus.PENDING, ClaimStatus.APPROVED, ClaimStatus.COMPLETED] },
      },
    });
    expect(prisma.claim.create).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ Id: 'clm-attempt-2', Status: ClaimStatus.PENDING })
    );
  });

  it.each([ClaimStatus.PENDING, ClaimStatus.APPROVED])(
    'prevents creating a second active claim when existing claim is %s',
    async (activeStatus) => {
      (prisma.report.findUnique as jest.Mock).mockResolvedValue(openFoundReport);
      (prisma.claim.findFirst as jest.Mock).mockResolvedValue({
        Id: 'clm-active',
        Status: activeStatus,
      });

      const req: any = {
        user: { Id: 'student-1', Role: Role.STUDENT },
        params: { id: 'rep-found-1' },
        body: {
          ProofAnswer: 'Bukti',
          OwnershipDescription: 'Ciri barang',
          ContactPhone: '08123',
        },
      };
      const res = createRes();

      await submitClaim(req, res, jest.fn());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        Message: 'Anda sudah memiliki klaim aktif untuk laporan ini',
      });
      expect(prisma.claim.create).not.toHaveBeenCalled();
    }
  );

  it('prevents resubmitting when user already has a COMPLETED claim on the report', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(openFoundReport);
    (prisma.claim.findFirst as jest.Mock).mockResolvedValue({
      Id: 'clm-done',
      Status: ClaimStatus.COMPLETED,
    });

    const req: any = {
      user: { Id: 'student-1', Role: Role.STUDENT },
      params: { id: 'rep-found-1' },
      body: {
        ProofAnswer: 'Bukti',
        OwnershipDescription: 'Ciri',
        ContactPhone: '08123',
      },
    };
    const res = createRes();

    await submitClaim(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      Message: 'Klaim untuk laporan ini sudah selesai dan tidak dapat diajukan ulang',
    });
    expect(prisma.claim.create).not.toHaveBeenCalled();
  });

  it('handles concurrent race P2002 from partial unique index cleanly as HTTP 400', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(openFoundReport);
    (prisma.claim.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.claim.create as jest.Mock).mockRejectedValue({ code: 'P2002' });

    const req: any = {
      user: { Id: 'student-1', Role: Role.STUDENT },
      params: { id: 'rep-found-1' },
      body: {
        ProofAnswer: 'Bukti',
        OwnershipDescription: 'Ciri',
        ContactPhone: '08123',
      },
    };
    const res = createRes();
    const next = jest.fn();

    await submitClaim(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      Message: 'Anda sudah memiliki klaim aktif untuk laporan ini',
    });
  });

  it('allows claimant to cancel own PENDING claim while preserving record', async () => {
    const pendingClaim = {
      Id: 'clm-1',
      ReportId: 'rep-found-1',
      ClaimantId: 'student-1',
      Status: ClaimStatus.PENDING,
      ProofAnswer: 'Bukti',
      OwnershipDescription: 'Ciri',
      ContactPhone: '08123',
      CreatedAt: new Date('2026-12-01T10:00:00.000Z'),
      UpdatedAt: new Date('2026-12-01T10:00:00.000Z'),
      Report: openFoundReport,
      Claimant: { Name: 'Budi' },
    };
    (prisma.claim.findUnique as jest.Mock).mockResolvedValue(pendingClaim);
    (prisma.claim.update as jest.Mock).mockResolvedValue({
      ...pendingClaim,
      Status: ClaimStatus.CANCELLED,
    });

    const req: any = { user: { Id: 'student-1', Role: Role.STUDENT }, params: { id: 'clm-1' } };
    const res = createRes();

    await cancelClaim(req, res, jest.fn());

    expect(prisma.claim.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { Id: 'clm-1' },
        data: { Status: ClaimStatus.CANCELLED },
      })
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ Id: 'clm-1', Status: ClaimStatus.CANCELLED })
    );
  });

  it.each([ClaimStatus.APPROVED, ClaimStatus.REJECTED, ClaimStatus.COMPLETED])(
    'rejects cancelling claim with non-PENDING status %s',
    async (status) => {
      (prisma.claim.findUnique as jest.Mock).mockResolvedValue({
        Id: 'clm-1',
        ClaimantId: 'student-1',
        Status: status,
      });

      const req: any = { user: { Id: 'student-1', Role: Role.STUDENT }, params: { id: 'clm-1' } };
      const res = createRes();

      await cancelClaim(req, res, jest.fn());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(prisma.claim.update).not.toHaveBeenCalled();
    }
  );

  it('rejects cancelling another user claim with HTTP 403', async () => {
    (prisma.claim.findUnique as jest.Mock).mockResolvedValue({
      Id: 'clm-1',
      ClaimantId: 'other-student',
      Status: ClaimStatus.PENDING,
    });

    const req: any = { user: { Id: 'student-1', Role: Role.STUDENT }, params: { id: 'clm-1' } };
    const res = createRes();

    await cancelClaim(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(403);
    expect(prisma.claim.update).not.toHaveBeenCalled();
  });
});

describe('Admin Reports, Status Transitions, Claim History & Search/Pagination', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getReportDetail returns complete report metadata, resolved images, and allowed next statuses', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      Id: 'rep-1',
      Type: ReportType.FOUND,
      Status: ReportStatus.OPEN,
      Title: 'Kunci Mobil Toyota',
      CategoryId: 'cat-1',
      Category: { Name: 'Kunci' },
      Location: 'Parkiran Selatan',
      Brand: 'Toyota',
      Color: 'Hitam',
      Description: 'Ditemukan dekat gerbang keluar.',
      EventAt: new Date('2026-12-01T08:00:00.000Z'),
      CreatedAt: new Date('2026-12-01T09:00:00.000Z'),
      UpdatedAt: new Date('2026-12-01T09:00:00.000Z'),
      VerifiedAt: new Date('2026-12-01T10:00:00.000Z'),
      ModeratorNote: 'Terverifikasi jelas',
      ReporterId: 'usr-1',
      Reporter: { Name: 'Siti Rahma', Email: 'siti@campus.ac.id', StudentNumber: '231001' },
      Verifier: { Name: 'Admin Utama' },
      Images: [
        { Id: 'img-1', FileName: 'key.jpg', FilePath: 'reports/key.jpg', MimeType: 'image/jpeg', SortOrder: 0, CreatedAt: new Date('2026-12-01T09:00:00.000Z') },
      ],
      _count: { Claims: 1, Handovers: 0 },
    });

    const req: any = { params: { id: 'rep-1' } };
    const res = createRes();

    await getReportDetail(req, res, jest.fn());

    expect(storageService.getImageUrl).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'rep-1',
        Title: 'Kunci Mobil Toyota',
        CategoryName: 'Kunci',
        ReporterName: 'Siti Rahma',
        VerifierName: 'Admin Utama',
        ClaimsCount: 1,
        Images: [expect.objectContaining({ ImageUrl: 'https://storage.example/key.jpg' })],
        AllowedNextStatuses: expect.not.arrayContaining([ReportStatus.ARCHIVED]),
      })
    );
  });

  it('rejects changing report status to ARCHIVED and rejects invalid transitions from RETURNED', async () => {
    await expect(
      adminService.changeReportStatus(Role.ADMIN, 'adm-1', 'rep-1', ReportStatus.ARCHIVED)
    ).rejects.toThrow(BadRequestError);

    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      Id: 'rep-1',
      Status: ReportStatus.RETURNED,
    });

    await expect(
      adminService.changeReportStatus(Role.ADMIN, 'adm-1', 'rep-1', ReportStatus.OPEN)
    ).rejects.toThrow('Transisi status dari RETURNED ke OPEN tidak diizinkan');
  });

  it('rejects deleting a report that has handover history', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      Id: 'rep-1',
      Title: 'Laptop',
      Images: [],
    });
    (prisma.claim.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.handover.findFirst as jest.Mock).mockResolvedValue({ Id: 'hnd-1' });

    await expect(adminService.deleteReport(Role.ADMIN, 'adm-1', 'rep-1')).rejects.toThrow(
      'Laporan tidak dapat dihapus karena memiliki riwayat serah terima'
    );
    expect(prisma.report.delete).not.toHaveBeenCalled();
  });

  it('getClaimDetail returns claimant, proof, decision, handover, and full chronological resubmission history', async () => {
    const attempt1 = {
      Id: 'clm-1',
      ReportId: 'rep-1',
      ClaimantId: 'usr-1',
      ProofAnswer: 'Bukti awal kurang lengkap',
      OwnershipDescription: 'Dompet hitam',
      ContactPhone: '081111111',
      Status: ClaimStatus.REJECTED,
      DecisionNote: 'Mohon sebutkan isi kartu di dalam dompet',
      DecidedById: 'adm-1',
      Decider: { Name: 'Admin Verifikator' },
      DecidedAt: new Date('2026-12-01T12:00:00.000Z'),
      CreatedAt: new Date('2026-12-01T10:00:00.000Z'),
      UpdatedAt: new Date('2026-12-01T12:00:00.000Z'),
      Report: { Title: 'Dompet Hitam', Type: 'FOUND', Status: 'RETURNED', Location: 'Kantin', Category: { Name: 'Dokumen' }, Images: [] },
      Claimant: { Name: 'Rudi Hartono', Email: 'rudi@campus.ac.id', StudentNumber: '231099' },
      Handovers: [],
    };

    const attempt2 = {
      ...attempt1,
      Id: 'clm-2',
      ProofAnswer: 'Ada KTM atas nama Rudi Hartono dan kartu perpustakaan',
      Status: ClaimStatus.COMPLETED,
      DecisionNote: 'Bukti cocok 100%',
      DecidedAt: new Date('2026-12-02T11:00:00.000Z'),
      CreatedAt: new Date('2026-12-02T09:00:00.000Z'),
      UpdatedAt: new Date('2026-12-02T14:00:00.000Z'),
      Handovers: [
        {
          Id: 'hnd-1',
          ReportId: 'rep-1',
          ClaimId: 'clm-2',
          AdminId: 'adm-2',
          Admin: { Name: 'Admin Serah Terima' },
          RecipientName: 'Rudi Hartono',
          HandoverLocation: 'Pos Satpam Utama',
          HandedOverAt: new Date('2026-12-02T14:00:00.000Z'),
          Note: 'Sudah menunjukkan KTM asli',
          CorrectionNote: null,
          CreatedAt: new Date('2026-12-02T14:00:00.000Z'),
        },
      ],
    };

    (prisma.claim.findUnique as jest.Mock).mockResolvedValue(attempt2);
    (prisma.claim.findMany as jest.Mock).mockResolvedValue([attempt1, attempt2]);

    const req: any = { params: { id: 'clm-2' } };
    const res = createRes();

    await getClaimDetail(req, res, jest.fn());

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Id: 'clm-2',
        ClaimantName: 'Rudi Hartono',
        DeciderName: 'Admin Verifikator',
        DecisionNote: 'Bukti cocok 100%',
        Handover: expect.objectContaining({
          RecipientName: 'Rudi Hartono',
          HandoverLocation: 'Pos Satpam Utama',
          AdminName: 'Admin Serah Terima',
        }),
        ClaimHistory: [
          expect.objectContaining({ Id: 'clm-1', AttemptNumber: 1, Status: ClaimStatus.REJECTED }),
          expect.objectContaining({ Id: 'clm-2', AttemptNumber: 2, Status: ClaimStatus.COMPLETED }),
        ],
      })
    );
  });

  it('listReports and listClaims apply server-side Search, Status, and Pagination cleanly', async () => {
    (prisma.report.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.report.count as jest.Mock).mockResolvedValue(25);

    const reqReports: any = {
      query: { Search: 'Laptop', Status: 'OPEN', Page: '2', PageSize: '10' },
    };
    const resReports = createRes();
    await listReports(reqReports, resReports, jest.fn());

    expect(prisma.report.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          Status: 'OPEN',
          OR: expect.arrayContaining([
            { Title: { contains: 'Laptop', mode: 'insensitive' } },
            { Reporter: { Name: { contains: 'Laptop', mode: 'insensitive' } } },
          ]),
        }),
        skip: 10,
        take: 10,
      })
    );
    expect(resReports.json).toHaveBeenCalledWith(
      expect.objectContaining({ Total: 25, Page: 2, PageSize: 10, TotalPages: 3 })
    );

    (prisma.claim.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.claim.count as jest.Mock).mockResolvedValue(12);

    const reqClaims: any = {
      query: { Search: 'Rudi', Status: 'CANCELLED', Page: '2', PageSize: '5' },
    };
    const resClaims = createRes();
    await listClaims(reqClaims, resClaims, jest.fn());

    expect(prisma.claim.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          Status: 'CANCELLED',
          OR: expect.arrayContaining([
            { Report: { Title: { contains: 'Rudi', mode: 'insensitive' } } },
            { Claimant: { Name: { contains: 'Rudi', mode: 'insensitive' } } },
          ]),
        }),
        skip: 5,
        take: 5,
      })
    );
    expect(resClaims.json).toHaveBeenCalledWith(
      expect.objectContaining({ Total: 12, Page: 2, PageSize: 5, TotalPages: 3 })
    );
  });
});
