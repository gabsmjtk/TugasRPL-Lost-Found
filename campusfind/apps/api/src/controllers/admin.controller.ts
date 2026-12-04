import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { z } from 'zod';
import { ReportStatus, ClaimStatus } from '@campusfind/shared';
import { adminService, ALLOWED_REPORT_STATUS_TRANSITIONS } from '../services/admin.service';
import { handoverService } from '../services/handover.service';
import { storageService } from '../services/storage.service';
import { notificationService } from '../services/notification.service';
import { toAdminFindingSummary } from './finding.controller';

async function toReportSummary(r: any) {
  const resolvedImages = Array.isArray(r.Images)
    ? await Promise.all(
        r.Images.map(async (img: any) => ({
          Id: img.Id,
          FileName: img.FileName,
          FilePath: img.FilePath,
          MimeType: img.MimeType,
          SortOrder: img.SortOrder,
          CreatedAt:
            img.CreatedAt instanceof Date ? img.CreatedAt.toISOString() : img.CreatedAt,
          ImageUrl: await storageService.getImageUrl(img),
        }))
      )
    : undefined;

  return {
    Id: r.Id,
    Type: r.Type,
    Status: r.Status,
    Title: r.Title,
    CategoryId: r.CategoryId,
    CategoryName: r.Category?.Name ?? '',
    Location: r.Location,
    EventAt: r.EventAt.toISOString(),
    CreatedAt: r.CreatedAt.toISOString(),
    UpdatedAt: r.UpdatedAt.toISOString(),
    ReporterId: r.ReporterId,
    ReporterName: r.Reporter?.Name ?? '',
    ReporterEmail: r.Reporter?.Email ?? '',
    ReporterStudentNumber: r.Reporter?.StudentNumber ?? null,
    ImageUrl: resolvedImages?.[0]?.ImageUrl,
    Images: resolvedImages,
    ModeratorNote: r.ModeratorNote ?? null,
    VerifiedAt: r.VerifiedAt?.toISOString() ?? null,
    VerifierName: r.Verifier?.Name ?? null,
    Brand: r.Brand ?? null,
    Color: r.Color ?? null,
    Description: r.Description,
  };
}

function toHandoverSummary(h: any) {
  return {
    Id: h.Id,
    ReportId: h.ReportId,
    ClaimId: h.ClaimId,
    AdminId: h.AdminId,
    AdminName: h.Admin?.Name ?? '',
    RecipientName: h.RecipientName,
    HandoverLocation: h.HandoverLocation,
    HandedOverAt: h.HandedOverAt instanceof Date ? h.HandedOverAt.toISOString() : h.HandedOverAt,
    Note: h.Note ?? null,
    CorrectionNote: h.CorrectionNote ?? null,
    CreatedAt: h.CreatedAt instanceof Date ? h.CreatedAt.toISOString() : h.CreatedAt,
  };
}

function toClaimSummary(c: any) {
  const handovers = Array.isArray(c.Handovers) ? c.Handovers.map(toHandoverSummary) : undefined;
  return {
    Id: c.Id,
    ReportId: c.ReportId,
    ReportTitle: c.Report?.Title ?? '',
    ClaimantId: c.ClaimantId,
    ClaimantName: c.Claimant?.Name ?? '',
    ClaimantEmail: c.Claimant?.Email ?? '',
    ProofAnswer: c.ProofAnswer,
    OwnershipDescription: c.OwnershipDescription,
    ContactPhone: c.ContactPhone,
    Status: c.Status,
    DecisionNote: c.DecisionNote ?? null,
    DecidedById: c.DecidedById ?? null,
    DeciderName: c.Decider?.Name ?? null,
    DecidedAt: c.DecidedAt?.toISOString() ?? null,
    CreatedAt: c.CreatedAt.toISOString(),
    UpdatedAt: c.UpdatedAt.toISOString(),
    Handover: handovers?.[0] ?? null,
    Handovers: handovers,
  };
}

async function logAudit(actorId: string, entityType: string, entityId: string, action: string, details?: object) {
  await prisma.auditLog.create({
    data: { ActorId: actorId, EntityType: entityType, EntityId: entityId, Action: action, Details: details ? JSON.stringify(details) : null },
  });
}

// ── Dashboard ──────────────────────────────────────────────────────────────────

export const dashboard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [pendingReports, openReports, pendingClaims, returnedItems, pendingReportList, pendingClaimList] =
      await Promise.all([
        prisma.report.count({ where: { Status: ReportStatus.PENDING } }),
        prisma.report.count({ where: { Status: ReportStatus.OPEN } }),
        prisma.claim.count({ where: { Status: ClaimStatus.PENDING } }),
        prisma.report.count({ where: { Status: ReportStatus.RETURNED } }),
        prisma.report.findMany({
          where: { Status: ReportStatus.PENDING },
          include: { Category: true, Images: { take: 1 }, Reporter: true },
          orderBy: { CreatedAt: 'desc' },
          take: 10,
        }),
        prisma.claim.findMany({
          where: { Status: ClaimStatus.PENDING },
          include: { Report: true, Claimant: true },
          orderBy: { CreatedAt: 'desc' },
          take: 10,
        }),
      ]);

    res.json({
      PendingReports: await Promise.all(pendingReportList.map(toReportSummary)),
      PendingClaims: pendingClaimList.map(toClaimSummary),
      Summary: {
        PendingReportsCount: pendingReports,
        OpenReportsCount: openReports,
        PendingClaimsCount: pendingClaims,
        ReturnedItemsCount: returnedItems,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── Reports ────────────────────────────────────────────────────────────────────

export const listReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Search, Status, Type, Page = '1', PageSize = '20' } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(Page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(PageSize, 10) || 20));
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (Status) where.Status = Status;
    if (Type) where.Type = Type;
    if (Search && Search.trim()) {
      const keyword = Search.trim();
      where.OR = [
        { Title: { contains: keyword, mode: 'insensitive' } },
        { Description: { contains: keyword, mode: 'insensitive' } },
        { Location: { contains: keyword, mode: 'insensitive' } },
        { Brand: { contains: keyword, mode: 'insensitive' } },
        { Color: { contains: keyword, mode: 'insensitive' } },
        { Category: { Name: { contains: keyword, mode: 'insensitive' } } },
        { Reporter: { Name: { contains: keyword, mode: 'insensitive' } } },
        { Reporter: { Email: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where,
        include: { Category: true, Images: { orderBy: { SortOrder: 'asc' }, take: 1 }, Reporter: true },
        orderBy: { CreatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.report.count({ where }),
    ]);

    res.json({
      Data: await Promise.all(reports.map(toReportSummary)),
      Total: total,
      Page: page,
      PageSize: pageSize,
      TotalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    next(err);
  }
};

export const getReportDetail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const report = await prisma.report.findUnique({
      where: { Id: id },
      include: {
        Category: true,
        Images: { orderBy: { SortOrder: 'asc' } },
        Reporter: true,
        Verifier: true,
        Findings: {
          include: {
            Finder: true,
            Decider: true,
            Handovers: {
              include: { Admin: true },
              orderBy: { HandedOverAt: 'desc' },
            },
          },
          orderBy: { CreatedAt: 'desc' },
        },
        _count: {
          select: {
            Claims: true,
            Handovers: true,
            Findings: true,
          },
        },
      },
    });

    if (!report) {
      return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    }

    const summary = await toReportSummary(report);
    const findings = Array.isArray((report as any).Findings)
      ? await Promise.all((report as any).Findings.map(toAdminFindingSummary))
      : [];

    res.json({
      ...summary,
      ClaimsCount: report._count?.Claims ?? 0,
      HandoversCount: report._count?.Handovers ?? 0,
      FindingsCount: (report._count as any)?.Findings ?? findings.length,
      Findings: findings,
      AllowedNextStatuses:
        ALLOWED_REPORT_STATUS_TRANSITIONS[report.Status as ReportStatus] ?? [],
    });
  } catch (err) {
    next(err);
  }
};

export const verifyReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;
    const { Status, ModeratorNote } = req.body as { Status: 'OPEN' | 'REJECTED'; ModeratorNote?: string };

    if (!['OPEN', 'REJECTED'].includes(Status))
      return res.status(400).json({ Message: 'Status tidak valid' });

    const report = await prisma.report.findUnique({ where: { Id: id } });
    if (!report) return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    if (report.Status !== ReportStatus.PENDING)
      return res.status(400).json({ Message: 'Hanya laporan pending yang dapat diverifikasi' });

    const [updated] = await prisma.$transaction([
      prisma.report.update({
        where: { Id: id },
        data: {
          Status: Status as ReportStatus,
          VerifiedAt: new Date(),
          VerifiedById: admin.Id,
          ModeratorNote: ModeratorNote ?? null,
        },
        include: { Category: true, Images: { take: 1 }, Reporter: true },
      }),
      prisma.auditLog.create({
        data: {
          ActorId: admin.Id,
          EntityType: 'Report',
          EntityId: id,
          Action: 'VERIFY',
          Details: JSON.stringify({
            Status,
            ModeratorNote,
            ReportId: report.Id,
            ReportTitle: report.Title,
            ReportType: report.Type,
          }),
        },
      }),
    ]);

    const isApproved = Status === 'OPEN';
    await notificationService.createNotification({
      UserId: report.ReporterId,
      Type: isApproved ? 'REPORT_APPROVED' : 'REPORT_REJECTED',
      Title: isApproved ? 'Laporan Anda Disetujui' : 'Laporan Anda Ditolak',
      Message: isApproved
        ? `Laporan "${report.Title}" telah diverifikasi dan sekarang aktif di katalog CampusFind.`
        : `Laporan "${report.Title}" ditolak oleh moderator.${ModeratorNote ? ` Catatan: ${ModeratorNote}` : ''}`,
      Link: `/reports/${report.Id}`,
      EntityType: 'Report',
      EntityId: report.Id,
      EventKey: `report-verify:${report.Id}:${Status}`,
    });

    res.json(await toReportSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const changeReportStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;
    const { Status, ModeratorNote } = req.body as { Status: string; ModeratorNote?: string };

    const updated = await adminService.changeReportStatus(
      admin.Role,
      admin.Id,
      id,
      Status as ReportStatus,
      ModeratorNote
    );

    res.json(await toReportSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const deleteReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;

    const result = await adminService.deleteReport(admin.Role, admin.Id, id);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

// ── Claims ─────────────────────────────────────────────────────────────────────

export const listClaims = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Search, Status, Page = '1', PageSize = '20' } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(Page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(PageSize, 10) || 20));
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (Status) where.Status = Status;
    if (Search && Search.trim()) {
      const keyword = Search.trim();
      where.OR = [
        { Report: { Title: { contains: keyword, mode: 'insensitive' } } },
        { Claimant: { Name: { contains: keyword, mode: 'insensitive' } } },
        { Claimant: { Email: { contains: keyword, mode: 'insensitive' } } },
        { ContactPhone: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [claims, total] = await Promise.all([
      prisma.claim.findMany({
        where,
        include: {
          Report: true,
          Claimant: true,
          Decider: { select: { Id: true, Name: true } },
          Handovers: {
            include: { Admin: { select: { Id: true, Name: true } } },
            orderBy: { HandedOverAt: 'desc' },
          },
        },
        orderBy: { CreatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.claim.count({ where }),
    ]);

    res.json({
      Data: claims.map(toClaimSummary),
      Total: total,
      Page: page,
      PageSize: pageSize,
      TotalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    next(err);
  }
};

export const getClaimDetail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const claim = await prisma.claim.findUnique({
      where: { Id: id },
      include: {
        Report: {
          include: {
            Category: true,
            Images: { orderBy: { SortOrder: 'asc' } },
          },
        },
        Claimant: true,
        Decider: true,
        Handovers: {
          include: { Admin: true },
          orderBy: { HandedOverAt: 'desc' },
        },
      },
    });

    if (!claim) {
      return res.status(404).json({ Message: 'Klaim tidak ditemukan' });
    }

    const historyRows = await prisma.claim.findMany({
      where: {
        ReportId: claim.ReportId,
        ClaimantId: claim.ClaimantId,
      },
      include: {
        Report: true,
        Claimant: true,
        Decider: true,
        Handovers: {
          include: { Admin: true },
          orderBy: { HandedOverAt: 'desc' },
        },
      },
      orderBy: { CreatedAt: 'asc' },
    });

    const reportImages = Array.isArray(claim.Report?.Images)
      ? await Promise.all(
          claim.Report.Images.map(async (img: any) => ({
            Id: img.Id,
            FileName: img.FileName,
            FilePath: img.FilePath,
            MimeType: img.MimeType,
            SortOrder: img.SortOrder,
            ImageUrl: await storageService.getImageUrl(img),
          }))
        )
      : [];

    const claimHistory = historyRows.map((row: any, idx: number) => ({
      ...toClaimSummary(row),
      AttemptNumber: idx + 1,
    }));

    res.json({
      ...toClaimSummary(claim),
      ClaimantStudentNumber: claim.Claimant?.StudentNumber ?? null,
      ReportType: claim.Report?.Type ?? null,
      ReportStatus: claim.Report?.Status ?? null,
      ReportLocation: claim.Report?.Location ?? '',
      ReportCategoryName: claim.Report?.Category?.Name ?? '',
      ReportImages: reportImages,
      ClaimHistory: claimHistory,
    });
  } catch (err) {
    next(err);
  }
};

export const decideClaim = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;
    const { Status, DecisionNote } = req.body as { Status: 'APPROVED' | 'REJECTED'; DecisionNote: string };

    const updated = await handoverService.decideClaim(admin.Id, id, { Status, DecisionNote });
    const reportTitle = (updated as any).Report?.Title ?? 'laporan barang';

    await logAudit(admin.Id, 'Claim', id, 'DECIDE', {
      Status,
      DecisionNote,
      ReportId: updated.ReportId,
      ReportTitle: reportTitle,
    });

    const isApproved = Status === 'APPROVED';
    await notificationService.createNotification({
      UserId: updated.ClaimantId,
      Type: isApproved ? 'CLAIM_APPROVED' : 'CLAIM_REJECTED',
      Title: isApproved ? 'Klaim Anda Disetujui' : 'Klaim Anda Ditolak',
      Message: isApproved
        ? `Klaim Anda untuk "${reportTitle}" telah disetujui administrator. Silakan koordinasikan pengambilan barang.`
        : `Klaim Anda untuk "${reportTitle}" ditolak. Catatan: ${DecisionNote}`,
      Link: '/dashboard',
      EntityType: 'Claim',
      EntityId: updated.Id,
      EventKey: `claim-decision:${updated.Id}:${Status}`,
    });

    res.json(toClaimSummary(updated));
  } catch (err) {
    next(err);
  }
};

// ── Handover ───────────────────────────────────────────────────────────────────

export const recordHandover = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { ReportId, ClaimId, RecipientName, HandoverLocation, Note } = req.body;

    const handover = await handoverService.recordHandover(admin.Id, {
      ReportId,
      ClaimId,
      RecipientName,
      HandoverLocation,
      Note,
    });

    const [report, claim] = await Promise.all([
      prisma.report.findUnique({ where: { Id: ReportId }, select: { Id: true, Title: true, ReporterId: true } }),
      ClaimId ? prisma.claim.findUnique({ where: { Id: ClaimId }, select: { Id: true, ClaimantId: true } }) : Promise.resolve(null),
    ]);

    const reportTitle = report?.Title ?? 'barang';

    await logAudit(admin.Id, 'Handover', handover.Id, 'RECORD', {
      ReportId,
      ClaimId,
      ReportTitle: reportTitle,
      RecipientName,
      HandoverLocation,
    });

    await notificationService.createNotifications([
      ...(report?.ReporterId
        ? [
            {
              UserId: report.ReporterId,
              Type: 'HANDOVER_COMPLETED',
              Title: 'Pengembalian Barang Telah Dicatat',
              Message: `Serah terima untuk barang "${reportTitle}" telah dicatat oleh administrator dan status laporan kini RETURNED.`,
              Link: `/reports/${ReportId}`,
              EntityType: 'Handover',
              EntityId: handover.Id,
              EventKey: `handover-completed:${handover.Id}:reporter`,
            },
          ]
        : []),
      ...(claim?.ClaimantId
        ? [
            {
              UserId: claim.ClaimantId,
              Type: 'HANDOVER_COMPLETED',
              Title: 'Serah Terima Barang Selesai Dicatat',
              Message: `Serah terima barang "${reportTitle}" telah dicatat oleh administrator. Status klaim Anda kini COMPLETED.`,
              Link: '/dashboard',
              EntityType: 'Handover',
              EntityId: handover.Id,
              EventKey: `handover-completed:${handover.Id}:claimant`,
            },
          ]
        : []),
    ]);

    res.status(201).json({
      Id: handover.Id,
      ReportId: handover.ReportId,
      ClaimId: handover.ClaimId,
      AdminId: handover.AdminId,
      RecipientName: handover.RecipientName,
      HandoverLocation: handover.HandoverLocation,
      HandedOverAt: handover.HandedOverAt.toISOString(),
      Note: handover.Note,
      CorrectionNote: handover.CorrectionNote,
      CreatedAt: handover.CreatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

// ── Categories ─────────────────────────────────────────────────────────────────

export const listCategories = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const cats = await prisma.category.findMany({ orderBy: { Name: 'asc' } });
    res.json(cats.map((c: any) => ({ ...c, CreatedAt: c.CreatedAt.toISOString(), UpdatedAt: c.UpdatedAt.toISOString() })));
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Name, Description } = req.body;
    if (!Name) return res.status(400).json({ Message: 'Nama kategori diperlukan' });

    const existing = await prisma.category.findUnique({ where: { Name } });
    if (existing) return res.status(400).json({ Message: 'Nama kategori sudah ada' });

    const cat = await prisma.category.create({ data: { Name, Description: Description ?? null } });
    res.status(201).json({ ...cat, CreatedAt: cat.CreatedAt.toISOString(), UpdatedAt: cat.UpdatedAt.toISOString() });
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { Name, Description } = req.body;

    const cat = await prisma.category.update({
      where: { Id: id },
      data: { Name, Description: Description ?? null },
    });
    res.json({ ...cat, CreatedAt: cat.CreatedAt.toISOString(), UpdatedAt: cat.UpdatedAt.toISOString() });
  } catch (err) {
    next(err);
  }
};

export const activateCategory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { IsActive } = req.body;

    const cat = await prisma.category.update({ where: { Id: id }, data: { IsActive: Boolean(IsActive) } });
    res.json({ ...cat, CreatedAt: cat.CreatedAt.toISOString(), UpdatedAt: cat.UpdatedAt.toISOString() });
  } catch (err) {
    next(err);
  }
};

// ── Users ──────────────────────────────────────────────────────────────────────

export const listUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Search, Role, Page = '1', PageSize = '20' } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(Page));
    const pageSize = Math.min(50, Math.max(1, parseInt(PageSize)));
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (Role) where.Role = Role;
    if (Search && Search.trim()) {
      const keyword = Search.trim();
      where.OR = [
        { Name: { contains: keyword, mode: 'insensitive' } },
        { Email: { contains: keyword, mode: 'insensitive' } },
        { StudentNumber: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: { Id: true, Name: true, Email: true, StudentNumber: true, Role: true, IsActive: true, CreatedAt: true, UpdatedAt: true },
        orderBy: { CreatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      Data: users.map((u: any) => ({ ...u, CreatedAt: u.CreatedAt.toISOString(), UpdatedAt: u.UpdatedAt.toISOString() })),
      Total: total, Page: page, PageSize: pageSize, TotalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    next(err);
  }
};

export const activateUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;
    const { IsActive } = req.body;

    const user = await prisma.user.update({
      where: { Id: id },
      data: { IsActive: Boolean(IsActive) },
      select: { Id: true, Name: true, Email: true, StudentNumber: true, Role: true, IsActive: true, CreatedAt: true, UpdatedAt: true },
    });

    await logAudit(admin.Id, 'User', id, 'CHANGE_ACTIVE', { IsActive });

    res.json({ ...user, CreatedAt: user.CreatedAt.toISOString(), UpdatedAt: user.UpdatedAt.toISOString() });
  } catch (err) {
    next(err);
  }
};
