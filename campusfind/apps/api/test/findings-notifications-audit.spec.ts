import {
  submitFinding,
  decideFinding,
  recordFindingHandover,
} from '../src/controllers/finding.controller';
import {
  getPublicActivities,
  listAdminAuditLogs,
  sanitizeAuditLogToPublicActivity,
} from '../src/controllers/activity.controller';
import { verifyReport, decideClaim, recordHandover } from '../src/controllers/admin.controller';
import { notificationService } from '../src/services/notification.service';
import { handoverService } from '../src/services/handover.service';
import { prisma } from '../src/utils/prisma';
import { storageService } from '../src/services/storage.service';
import { ClaimStatus, FindingStatus, ReportStatus, ReportType, Role } from '@campusfind/shared';
import { BadRequestError, ForbiddenError } from '../src/utils/errors';

jest.mock('../src/utils/prisma', () => {
  const mockPrisma: any = {
    report: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    claim: {
      findUnique: jest.fn(),
    },
    findingReport: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    handover: {
      create: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    notification: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
  mockPrisma.$transaction = jest.fn(async (arg: any) => {
    if (typeof arg === 'function') return arg(mockPrisma);
    if (Array.isArray(arg)) return Promise.all(arg);
    return arg;
  });
  return { prisma: mockPrisma };
});

jest.mock('../src/services/storage.service', () => ({
  storageService: {
    uploadReportImage: jest.fn(),
    deleteReportImages: jest.fn().mockResolvedValue(undefined),
    getImageUrl: jest.fn(async (img: any) => `https://storage.example/${img.FileName}`),
  },
}));

jest.mock('../src/services/handover.service', () => ({
  handoverService: {
    decideClaim: jest.fn(),
    recordHandover: jest.fn(),
  },
}));

const createRes = () => {
  const res: any = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe('Finding Submissions ("Saya Menemukan Barang Ini") & Admin Moderation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(async (arg: any) =>
      typeof arg === 'function' ? arg(prisma) : Array.isArray(arg) ? Promise.all(arg) : arg
    );
    (prisma.notification.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.notification.create as jest.Mock).mockImplementation(async ({ data }: any) => ({
      Id: `notif-${Math.random()}`,
      ...data,
    }));
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ Id: 'admin-1' }]);
    (prisma.findingReport.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.report.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
  });

  const openLostReport = {
    Id: 'rep-lost-1',
    ReporterId: 'owner-1',
    Type: ReportType.LOST,
    Status: ReportStatus.OPEN,
    Title: 'Dompet Kulit Coklat',
  };

  it('saves FindingReport linked to LOST report, allows multiple submissions, writes AuditLog, and notifies owner & admins without leaking private data', async () => {
    (prisma.report.findUnique as jest.Mock).mockResolvedValue(openLostReport);
    (storageService.uploadReportImage as jest.Mock).mockResolvedValue({
      FileName: 'proof-1.jpg',
      FilePath: 'reports/proof-1.jpg',
      MimeType: 'image/jpeg',
    });
    (prisma.findingReport.create as jest.Mock)
      .mockResolvedValueOnce({
        Id: 'find-1',
        ReportId: 'rep-lost-1',
        FinderId: 'finder-1',
        Status: FindingStatus.PENDING,
        CreatedAt: new Date('2026-12-03T10:00:00.000Z'),
        Report: openLostReport,
        Finder: { Id: 'finder-1', Name: 'Penemu Satu' },
      })
      .mockResolvedValueOnce({
        Id: 'find-2',
        ReportId: 'rep-lost-1',
        FinderId: 'finder-2',
        Status: FindingStatus.PENDING,
        CreatedAt: new Date('2026-12-03T11:00:00.000Z'),
        Report: openLostReport,
        Finder: { Id: 'finder-2', Name: 'Penemu Dua' },
      });

    // Submission #1 (with photo)
    const req1: any = {
      user: { Id: 'finder-1', Role: Role.STUDENT },
      params: { id: 'rep-lost-1' },
      body: {
        FoundAt: '2026-12-03T09:30:00.000Z',
        FoundLocation: 'Ruang Baca Lt. 2 meja pojok rahasia',
        ItemCondition: 'Baik dan utuh',
        Description: 'Ditemukan di bawah kursi dengan gantungan kecil',
        ContactPhone: '081299998888',
      },
      file: { originalname: 'proof.jpg', mimetype: 'image/jpeg', buffer: Buffer.from('img') },
    };
    const res1 = createRes();
    await submitFinding(req1, res1, jest.fn());

    expect(res1.status).toHaveBeenCalledWith(201);
    expect(prisma.findingReport.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ReportId: 'rep-lost-1',
          FinderId: 'finder-1',
          Status: FindingStatus.PENDING,
          ImageFilePath: 'reports/proof-1.jpg',
        }),
      })
    );
    // Must NOT update report status to RETURNED or create a new Report
    expect(prisma.report.update).not.toHaveBeenCalled();

    // Owner notification must NOT leak finder's private phone or detailed location
    const notifCalls = (prisma.notification.create as jest.Mock).mock.calls.map((c) => c[0].data);
    const ownerNotif = notifCalls.find((n) => n.UserId === 'owner-1');
    const adminNotif = notifCalls.find((n) => n.UserId === 'admin-1');
    expect(ownerNotif).toBeTruthy();
    expect(ownerNotif.Message).not.toContain('081299998888');
    expect(ownerNotif.Message).not.toContain('meja pojok rahasia');
    expect(adminNotif).toBeTruthy();

    // Submission #2 by another user on the SAME lost report is stored separately
    const req2: any = {
      user: { Id: 'finder-2', Role: Role.STUDENT },
      params: { id: 'rep-lost-1' },
      body: {
        FoundAt: '2026-12-03T10:30:00.000Z',
        FoundLocation: 'Koridor Gedung B',
        ItemCondition: 'Sedikit basah',
        Description: 'Mirip deskripsi di laporan, disimpan di pos satpam',
        ContactPhone: '081377776666',
      },
    };
    const res2 = createRes();
    await submitFinding(req2, res2, jest.fn());
    expect(res2.status).toHaveBeenCalledWith(201);
    expect(prisma.findingReport.create).toHaveBeenCalledTimes(2);
  });

  it('rejects owner submitting finding on own LOST report and rejects non-OPEN or FOUND reports', async () => {
    const validBody = {
      FoundAt: '2026-12-03T09:30:00.000Z',
      FoundLocation: 'Kantin',
      ItemCondition: 'Baik',
      Description: 'Ditemukan di dekat kasir kantin.',
      ContactPhone: '08123456789',
    };

    // Owner cannot submit on own report
    (prisma.report.findUnique as jest.Mock).mockResolvedValueOnce(openLostReport);
    const resOwner = createRes();
    await submitFinding(
      { user: { Id: 'owner-1' }, params: { id: 'rep-lost-1' }, body: validBody } as any,
      resOwner,
      jest.fn()
    );
    expect(resOwner.status).toHaveBeenCalledWith(400);

    // PENDING report rejected
    (prisma.report.findUnique as jest.Mock).mockResolvedValueOnce({
      ...openLostReport,
      Status: ReportStatus.PENDING,
    });
    const resPending = createRes();
    await submitFinding(
      { user: { Id: 'finder-1' }, params: { id: 'rep-lost-1' }, body: validBody } as any,
      resPending,
      jest.fn()
    );
    expect(resPending.status).toHaveBeenCalledWith(400);

    // FOUND report rejected
    (prisma.report.findUnique as jest.Mock).mockResolvedValueOnce({
      ...openLostReport,
      Type: ReportType.FOUND,
    });
    const resFound = createRes();
    await submitFinding(
      { user: { Id: 'finder-1' }, params: { id: 'rep-lost-1' }, body: validBody } as any,
      resFound,
      jest.fn()
    );
    expect(resFound.status).toHaveBeenCalledWith(400);
    expect(prisma.findingReport.create).not.toHaveBeenCalled();
  });

  it('decideFinding APPROVES finding -> moves report to MATCHED (not RETURNED), writes AuditLog, and notifies finder & owner', async () => {
    const pendingFinding = {
      Id: 'find-1',
      ReportId: 'rep-lost-1',
      FinderId: 'finder-1',
      Status: FindingStatus.PENDING,
      FoundAt: new Date('2026-12-03T09:00:00.000Z'),
      FoundLocation: 'Perpustakaan',
      ItemCondition: 'Baik',
      Description: 'Ciri cocok',
      ContactPhone: '08123456789',
      CreatedAt: new Date(),
      UpdatedAt: new Date(),
      Report: openLostReport,
      Finder: { Id: 'finder-1', Name: 'Penemu' },
    };

    (prisma.findingReport.findUnique as jest.Mock)
      .mockResolvedValueOnce(pendingFinding)
      .mockResolvedValueOnce({
        ...pendingFinding,
        Status: FindingStatus.APPROVED,
        DecisionNote: 'Foto dan ciri cocok dengan laporan',
        Decider: { Name: 'Admin 1' },
      });

    const req: any = {
      user: { Id: 'admin-1', Role: Role.ADMIN },
      params: { id: 'find-1' },
      body: { Status: 'APPROVED', DecisionNote: 'Foto dan ciri cocok dengan laporan' },
    };
    const res = createRes();

    await decideFinding(req, res, jest.fn());

    expect(prisma.findingReport.updateMany).toHaveBeenCalledWith({
      where: { Id: 'find-1', Status: FindingStatus.PENDING },
      data: expect.objectContaining({
        Status: FindingStatus.APPROVED,
        DecidedById: 'admin-1',
        DecisionNote: 'Foto dan ciri cocok dengan laporan',
      }),
    });
    expect(prisma.report.update).toHaveBeenCalledWith({
      where: { Id: 'rep-lost-1' },
      data: { Status: ReportStatus.MATCHED },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ Action: 'DECIDE_FINDING', EntityId: 'find-1' }),
      })
    );
    expect(prisma.notification.create).toHaveBeenCalledTimes(2);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ Id: 'find-1', Status: FindingStatus.APPROVED })
    );
  });

  it('rejects a conflicting second admin decision when the finding is no longer PENDING', async () => {
    const pendingFinding = {
      Id: 'find-1',
      ReportId: 'rep-lost-1',
      FinderId: 'finder-1',
      Status: FindingStatus.PENDING,
      Report: openLostReport,
      Finder: { Id: 'finder-1', Name: 'Penemu' },
    };
    (prisma.findingReport.findUnique as jest.Mock).mockResolvedValueOnce(pendingFinding);
    (prisma.findingReport.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 });

    const req: any = {
      user: { Id: 'admin-2', Role: Role.ADMIN },
      params: { id: 'find-1' },
      body: { Status: 'REJECTED', DecisionNote: 'Tidak cocok' },
    };
    const next = jest.fn();
    const res = createRes();

    await decideFinding(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(BadRequestError));
    expect(prisma.report.update).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
    expect(prisma.notification.create).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });
  it('recordFindingHandover marks report RETURNED and finding COMPLETED only upon actual handover and notifies both parties', async () => {
    const approvedFinding = {
      Id: 'find-1',
      ReportId: 'rep-lost-1',
      FinderId: 'finder-1',
      Status: FindingStatus.APPROVED,
      Report: { ...openLostReport, Status: ReportStatus.MATCHED },
      Finder: { Id: 'finder-1', Name: 'Penemu' },
    };

    (prisma.findingReport.findUnique as jest.Mock).mockResolvedValue(approvedFinding);
    (prisma.handover.create as jest.Mock).mockResolvedValue({
      Id: 'hnd-find-1',
      ReportId: 'rep-lost-1',
      FindingId: 'find-1',
      AdminId: 'admin-1',
      Admin: { Name: 'Admin 1' },
      RecipientName: 'Pemilik Asli',
      HandoverLocation: 'Pos Satpam Utama',
      HandedOverAt: new Date('2026-12-03T15:00:00.000Z'),
      Note: 'KTM sesuai',
      CreatedAt: new Date('2026-12-03T15:00:00.000Z'),
    });

    const req: any = {
      user: { Id: 'admin-1', Role: Role.ADMIN },
      params: { id: 'find-1' },
      body: {
        RecipientName: 'Pemilik Asli',
        HandoverLocation: 'Pos Satpam Utama',
        Note: 'KTM sesuai',
      },
    };
    const res = createRes();

    await recordFindingHandover(req, res, jest.fn());

    expect(prisma.findingReport.updateMany).toHaveBeenCalledWith({
      where: { Id: 'find-1', Status: FindingStatus.APPROVED },
      data: { Status: FindingStatus.COMPLETED },
    });
    expect(prisma.report.updateMany).toHaveBeenCalledWith({
      where: {
        Id: 'rep-lost-1',
        Status: { in: [ReportStatus.OPEN, ReportStatus.MATCHED, ReportStatus.CLAIMED] },
      },
      data: { Status: ReportStatus.RETURNED },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ Action: 'RECORD_FINDING_HANDOVER' }),
      })
    );
    expect(prisma.notification.create).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('rejects a concurrent duplicate handover when the finding is no longer APPROVED', async () => {
    const approvedFinding = {
      Id: 'find-1',
      ReportId: 'rep-lost-1',
      FinderId: 'finder-1',
      Status: FindingStatus.APPROVED,
      Report: { ...openLostReport, Status: ReportStatus.MATCHED },
      Finder: { Id: 'finder-1', Name: 'Penemu' },
    };
    (prisma.findingReport.findUnique as jest.Mock).mockResolvedValue(approvedFinding);
    (prisma.findingReport.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 });

    const req: any = {
      user: { Id: 'admin-2', Role: Role.ADMIN },
      params: { id: 'find-1' },
      body: {
        RecipientName: 'Pemilik Asli',
        HandoverLocation: 'Pos Satpam Utama',
      },
    };
    const next = jest.fn();
    const res = createRes();

    await recordFindingHandover(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(BadRequestError));
    expect(prisma.handover.create).not.toHaveBeenCalled();
    expect(prisma.report.updateMany).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('Notifications, Audit Log & Public Activity Sanitization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(async (arg: any) =>
      typeof arg === 'function' ? arg(prisma) : Array.isArray(arg) ? Promise.all(arg) : arg
    );
    (prisma.notification.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.notification.create as jest.Mock).mockImplementation(async ({ data }: any) => ({
      Id: 'notif-1',
      ...data,
    }));
  });

  it('creates notifications for report verification, claim decision, and handover, and prevents duplicates via EventKey', async () => {
    // 1. Report approved notification
    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      Id: 'rep-1',
      ReporterId: 'usr-1',
      Title: 'Kunci Motor',
      Type: ReportType.LOST,
      Status: ReportStatus.PENDING,
    });
    (prisma.report.update as jest.Mock).mockResolvedValue({
      Id: 'rep-1',
      ReporterId: 'usr-1',
      Title: 'Kunci Motor',
      Type: ReportType.LOST,
      Status: ReportStatus.OPEN,
      EventAt: new Date(),
      CreatedAt: new Date(),
      UpdatedAt: new Date(),
      Images: [],
    });

    await verifyReport(
      { user: { Id: 'adm-1' }, params: { id: 'rep-1' }, body: { Status: 'OPEN' } } as any,
      createRes(),
      jest.fn()
    );
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          UserId: 'usr-1',
          Type: 'REPORT_APPROVED',
          EventKey: 'report-verify:rep-1:OPEN',
        }),
      })
    );

    // 2. Claim rejected notification
    (handoverService.decideClaim as jest.Mock).mockResolvedValue({
      Id: 'clm-1',
      ReportId: 'rep-2',
      ClaimantId: 'usr-2',
      Status: ClaimStatus.REJECTED,
      DecisionNote: 'Bukti belum cukup',
      CreatedAt: new Date(),
      UpdatedAt: new Date(),
      Report: { Title: 'Earphone Putih' },
      Claimant: { Name: 'Sinta' },
    });
    await decideClaim(
      {
        user: { Id: 'adm-1' },
        params: { id: 'clm-1' },
        body: { Status: 'REJECTED', DecisionNote: 'Bukti belum cukup' },
      } as any,
      createRes(),
      jest.fn()
    );
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          UserId: 'usr-2',
          Type: 'CLAIM_REJECTED',
        }),
      })
    );

    // 3. Handover completed notification to reporter and claimant
    (handoverService.recordHandover as jest.Mock).mockResolvedValue({
      Id: 'hnd-1',
      ReportId: 'rep-2',
      ClaimId: 'clm-1',
      AdminId: 'adm-1',
      RecipientName: 'Sinta',
      HandoverLocation: 'Pos Satpam',
      HandedOverAt: new Date(),
      Note: null,
      CorrectionNote: null,
      CreatedAt: new Date(),
    });
    (prisma.report.findUnique as jest.Mock).mockResolvedValue({
      Id: 'rep-2',
      Title: 'Earphone Putih',
      ReporterId: 'usr-finder',
    });
    (prisma.claim.findUnique as jest.Mock).mockResolvedValue({
      Id: 'clm-1',
      ClaimantId: 'usr-2',
    });
    await recordHandover(
      {
        user: { Id: 'adm-1' },
        body: {
          ReportId: 'rep-2',
          ClaimId: 'clm-1',
          RecipientName: 'Sinta',
          HandoverLocation: 'Pos Satpam',
        },
      } as any,
      createRes(),
      jest.fn()
    );
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          UserId: 'usr-finder',
          Type: 'HANDOVER_COMPLETED',
        }),
      })
    );

    // 4. Duplicate EventKey is skipped cleanly
    (prisma.notification.create as jest.Mock).mockClear();
    (prisma.notification.findFirst as jest.Mock).mockResolvedValueOnce({ Id: 'existing-notif' });
    await notificationService.createNotification({
      UserId: 'usr-1',
      Type: 'REPORT_APPROVED',
      Title: 'Dup',
      Message: 'Dup',
      EventKey: 'report-verify:rep-1:OPEN',
    });
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('markAsRead validates ownership (403 for other user) and marks own notification as read', async () => {
    (prisma.notification.findUnique as jest.Mock).mockResolvedValueOnce({
      Id: 'n-1',
      UserId: 'other-user',
      IsRead: false,
    });
    await expect(notificationService.markAsRead('usr-1', 'n-1')).rejects.toThrow(ForbiddenError);

    (prisma.notification.findUnique as jest.Mock).mockResolvedValueOnce({
      Id: 'n-2',
      UserId: 'usr-1',
      IsRead: false,
    });
    (prisma.notification.update as jest.Mock).mockResolvedValueOnce({
      Id: 'n-2',
      IsRead: true,
      ReadAt: new Date('2026-12-03T12:00:00.000Z'),
    });
    const res = await notificationService.markAsRead('usr-1', 'n-2');
    expect(res.IsRead).toBe(true);
  });

  it('listAdminAuditLogs returns complete internal audit logs with actor metadata', async () => {
    (prisma.auditLog.findMany as jest.Mock).mockResolvedValue([
      {
        Id: 'log-1',
        ActorId: 'adm-1',
        Actor: { Id: 'adm-1', Name: 'Admin Utama', Email: 'admin@campus.ac.id', Role: 'ADMIN' },
        EntityType: 'Report',
        EntityId: 'rep-1',
        Action: 'VERIFY',
        Details: JSON.stringify({ Status: 'OPEN', ModeratorNote: 'Catatan internal admin' }),
        CreatedAt: new Date('2026-12-03T10:00:00.000Z'),
      },
    ]);
    (prisma.auditLog.count as jest.Mock).mockResolvedValue(1);

    const res = createRes();
    await listAdminAuditLogs({ query: { EntityType: 'Report', Page: '1' } } as any, res, jest.fn());

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        Total: 1,
        Data: [
          expect.objectContaining({
            ActorName: 'Admin Utama',
            Action: 'VERIFY',
            EntityType: 'Report',
            Details: expect.objectContaining({ ModeratorNote: 'Catatan internal admin' }),
          }),
        ],
      })
    );
  });

  it('getPublicActivities strictly filters out internal/rejected logs and strips all sensitive details', async () => {
    (prisma.auditLog.findMany as jest.Mock).mockResolvedValue([
      {
        Id: 'log-safe-1',
        Action: 'VERIFY',
        EntityType: 'Report',
        EntityId: 'rep-1',
        Details: JSON.stringify({
          Status: 'OPEN',
          ReportId: 'rep-1',
          ModeratorNote: 'RAHASIA_ADMIN_NOTE',
        }),
        CreatedAt: new Date('2026-12-03T10:00:00.000Z'),
      },
      {
        Id: 'log-rejected',
        Action: 'VERIFY',
        EntityType: 'Report',
        EntityId: 'rep-2',
        Details: JSON.stringify({
          Status: 'REJECTED',
          ReportTitle: 'Spam',
          ModeratorNote: 'Ditolak karena spam',
        }),
        CreatedAt: new Date('2026-12-03T09:50:00.000Z'),
      },
      {
        Id: 'log-handover',
        Action: 'RECORD',
        EntityType: 'Handover',
        EntityId: 'hnd-1',
        Details: JSON.stringify({
          ReportId: 'rep-3',
          ReportTitle: 'Kunci Motor',
          RecipientName: 'NAMA_PENERIMA_RAHASIA',
          HandoverLocation: 'POS_SATPAM_RAHASIA_LT2',
          ContactPhone: '081299990000',
        }),
        CreatedAt: new Date('2026-12-03T09:40:00.000Z'),
      },
    ]);

    (prisma.report.findMany as jest.Mock).mockResolvedValue([
      {
        Id: 'rep-1',
        Title: 'Jaket Biru',
        Type: 'LOST',
        Location: 'Perpustakaan',
        Category: { Name: 'Pakaian' },
      },
      {
        Id: 'rep-3',
        Title: 'Kunci Motor',
        Type: 'FOUND',
        Location: 'Kantin',
        Category: { Name: 'Aksesori' },
      },
    ]);

    const res = createRes();
    await getPublicActivities({ query: {} } as any, res, jest.fn());

    expect(prisma.report.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          Id: { in: ['rep-1', 'rep-3'] },
          Status: {
            in: [
              ReportStatus.OPEN,
              ReportStatus.MATCHED,
              ReportStatus.CLAIMED,
              ReportStatus.RETURNED,
            ],
          },
        }),
      })
    );

    const payload = res.json.mock.calls[0][0];
    expect(payload.Data).toHaveLength(2);

    const serialized = JSON.stringify(payload);
    expect(serialized).toContain('Jaket Biru');
    expect(serialized).toContain('Kunci Motor');
    expect(payload.Data[0]).toEqual(
      expect.objectContaining({
        ReportTitle: 'Jaket Biru',
        CategoryName: 'Pakaian',
        Location: 'Perpustakaan',
        ReportType: 'LOST',
      })
    );
    expect(payload.Data[1]).toEqual(
      expect.objectContaining({
        ReportTitle: 'Kunci Motor',
        CategoryName: 'Aksesori',
        Location: 'Kantin',
        ReportType: 'FOUND',
      })
    );
    // Zero sensitive info allowed in public feed!
    expect(serialized).not.toContain('RAHASIA_ADMIN_NOTE');
    expect(serialized).not.toContain('NAMA_PENERIMA_RAHASIA');
    expect(serialized).not.toContain('POS_SATPAM_RAHASIA_LT2');
    expect(serialized).not.toContain('081299990000');
    expect(serialized).not.toContain('Ditolak karena spam');

    // Internal deletion / user actions return null
    expect(
      sanitizeAuditLogToPublicActivity({
        Id: 'x',
        Action: 'DELETE_REPORT',
        EntityType: 'Report',
        EntityId: 'r',
        Details: '{}',
        CreatedAt: new Date(),
      })
    ).toBeNull();
  });
});
