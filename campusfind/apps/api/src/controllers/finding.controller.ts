import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { FindingStatus, ReportStatus, ReportType } from '@campusfind/shared';
import { storageService } from '../services/storage.service';
import { notificationService } from '../services/notification.service';
import { BadRequestError } from '../utils/errors';

const submitFindingSchema = z.object({
  FoundAt: z.string().min(1, 'Tanggal dan waktu penemuan diperlukan'),
  FoundLocation: z.string().trim().min(2, 'Lokasi penemuan diperlukan').max(255),
  ItemCondition: z.string().trim().min(2, 'Kondisi barang diperlukan').max(255),
  Description: z.string().trim().min(5, 'Deskripsi tambahan diperlukan').max(1000),
  ContactPhone: z.string().trim().min(6, 'Nomor kontak penemu diperlukan').max(30),
});

const decideFindingSchema = z.object({
  Status: z.enum(['APPROVED', 'REJECTED']),
  DecisionNote: z.string().trim().min(1, 'Catatan atau alasan keputusan diperlukan').max(1000),
});

const findingHandoverSchema = z.object({
  RecipientName: z.string().trim().min(2, 'Nama penerima diperlukan').max(150),
  HandoverLocation: z.string().trim().min(2, 'Lokasi serah terima diperlukan').max(255),
  Note: z.string().trim().max(1000).optional(),
});

export async function toAdminFindingSummary(f: any) {
  const imageUrl =
    f.ImageFileName || f.ImageFilePath
      ? await storageService.getImageUrl({
          FileName: f.ImageFileName || '',
          FilePath: f.ImageFilePath,
        })
      : null;

  const handovers = Array.isArray(f.Handovers)
    ? f.Handovers.map((h: any) => ({
        Id: h.Id,
        ReportId: h.ReportId,
        FindingId: h.FindingId ?? null,
        AdminId: h.AdminId,
        AdminName: h.Admin?.Name ?? '',
        RecipientName: h.RecipientName,
        HandoverLocation: h.HandoverLocation,
        HandedOverAt:
          h.HandedOverAt instanceof Date ? h.HandedOverAt.toISOString() : h.HandedOverAt,
        Note: h.Note ?? null,
        CreatedAt: h.CreatedAt instanceof Date ? h.CreatedAt.toISOString() : h.CreatedAt,
      }))
    : [];

  return {
    Id: f.Id,
    ReportId: f.ReportId,
    ReportTitle: f.Report?.Title ?? '',
    ReportStatus: f.Report?.Status ?? null,
    FinderId: f.FinderId,
    FinderName: f.Finder?.Name ?? '',
    FinderEmail: f.Finder?.Email ?? '',
    FoundAt: f.FoundAt instanceof Date ? f.FoundAt.toISOString() : f.FoundAt,
    FoundLocation: f.FoundLocation,
    ItemCondition: f.ItemCondition,
    Description: f.Description,
    ContactPhone: f.ContactPhone,
    ImageUrl: imageUrl,
    Status: f.Status,
    DecidedById: f.DecidedById ?? null,
    DeciderName: f.Decider?.Name ?? null,
    DecidedAt: f.DecidedAt instanceof Date ? f.DecidedAt.toISOString() : (f.DecidedAt ?? null),
    DecisionNote: f.DecisionNote ?? null,
    CreatedAt: f.CreatedAt instanceof Date ? f.CreatedAt.toISOString() : f.CreatedAt,
    UpdatedAt: f.UpdatedAt instanceof Date ? f.UpdatedAt.toISOString() : f.UpdatedAt,
    Handover: handovers[0] ?? null,
    Handovers: handovers,
  };
}

export const submitFinding = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id: reportId } = req.params;
    const data = submitFindingSchema.parse(req.body);

    const parsedFoundAt = new Date(data.FoundAt);
    if (Number.isNaN(parsedFoundAt.getTime())) {
      return res.status(400).json({ Message: 'Format tanggal dan waktu penemuan tidak valid' });
    }

    const report = await prisma.report.findUnique({ where: { Id: reportId } });
    if (!report) {
      return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    }
    if (report.Type !== ReportType.LOST) {
      return res.status(400).json({
        Message: 'Pengajuan penemuan hanya berlaku untuk laporan barang hilang',
      });
    }
    if (report.Status !== ReportStatus.OPEN) {
      return res.status(400).json({
        Message: 'Pengajuan penemuan hanya tersedia untuk laporan aktif yang sudah disetujui',
      });
    }
    if (report.ReporterId === user.Id) {
      return res.status(400).json({
        Message: 'Anda tidak dapat mengajukan informasi penemuan pada laporan Anda sendiri',
      });
    }

    const file = req.file as Express.Multer.File | undefined;
    let uploadedImage: { FileName: string; FilePath: string; MimeType: string } | null = null;
    if (file) {
      uploadedImage = await storageService.uploadReportImage({
        originalname: file.originalname,
        mimetype: file.mimetype,
        buffer: file.buffer,
      });
    }

    let finding;
    try {
      finding = await prisma.findingReport.create({
        data: {
          ReportId: reportId,
          FinderId: user.Id,
          FoundAt: parsedFoundAt,
          FoundLocation: data.FoundLocation,
          ItemCondition: data.ItemCondition,
          Description: data.Description,
          ContactPhone: data.ContactPhone,
          ImageFileName: uploadedImage?.FileName ?? null,
          ImageFilePath: uploadedImage?.FilePath ?? null,
          ImageMimeType: uploadedImage?.MimeType ?? null,
          Status: FindingStatus.PENDING,
        },
        include: {
          Report: true,
          Finder: true,
        },
      });
    } catch (dbErr) {
      if (uploadedImage) {
        await storageService.deleteReportImages([uploadedImage]);
      }
      throw dbErr;
    }

    await prisma.auditLog
      .create({
        data: {
          ActorId: user.Id,
          EntityType: 'FindingReport',
          EntityId: finding.Id,
          Action: 'SUBMIT_FINDING',
          Details: JSON.stringify({
            ReportId: report.Id,
            ReportTitle: report.Title,
          }),
        },
      })
      .catch(() => null);

    // Notify report owner (without leaking private contact/location/photo) & active admins
    await Promise.all([
      notificationService.createNotification({
        UserId: report.ReporterId,
        Type: 'FINDING_SUBMITTED',
        Title: 'Ada Informasi Penemuan Barang Anda',
        Message: `Seorang pengguna mengirimkan informasi penemuan untuk laporan "${report.Title}". Moderator akan segera memverifikasinya.`,
        Link: `/reports/${report.Id}`,
        EntityType: 'FindingReport',
        EntityId: finding.Id,
        EventKey: `finding-submitted:${finding.Id}`,
      }),
      notificationService.notifyAdmins({
        Type: 'FINDING_SUBMITTED',
        Title: 'Pengajuan Temuan Baru Menunggu Verifikasi',
        Message: `Terdapat pengajuan informasi penemuan baru untuk laporan "${report.Title}".`,
        Link: `/admin?tab=reports`,
        EntityType: 'FindingReport',
        EntityId: finding.Id,
        EventKey: `finding-submitted-admin:${finding.Id}`,
      }),
    ]);

    res.status(201).json({
      Id: finding.Id,
      ReportId: finding.ReportId,
      Status: finding.Status,
      CreatedAt: finding.CreatedAt.toISOString(),
      Message:
        'Informasi penemuan berhasil dikirim. Moderator kampus akan meninjau sebelum menghubungi pemilik laporan.',
    });
  } catch (err) {
    next(err);
  }
};

export const listAdminFindings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Status, ReportId, Search, Page = '1', PageSize = '20' } = req.query as Record<
      string,
      string
    >;
    const page = Math.max(1, parseInt(Page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(PageSize, 10) || 20));
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (Status) where.Status = Status;
    if (ReportId) where.ReportId = ReportId;
    if (Search && Search.trim()) {
      const keyword = Search.trim();
      where.OR = [
        { Report: { Title: { contains: keyword, mode: 'insensitive' } } },
        { Finder: { Name: { contains: keyword, mode: 'insensitive' } } },
        { FoundLocation: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.findingReport.findMany({
        where,
        include: {
          Report: true,
          Finder: true,
          Decider: true,
          Handovers: {
            include: { Admin: true },
            orderBy: { HandedOverAt: 'desc' },
          },
        },
        orderBy: { CreatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.findingReport.count({ where }),
    ]);

    res.json({
      Data: await Promise.all(rows.map(toAdminFindingSummary)),
      Total: total,
      Page: page,
      PageSize: pageSize,
      TotalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    next(err);
  }
};

export const decideFinding = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id } = req.params;
    const { Status, DecisionNote } = decideFindingSchema.parse(req.body);

    const finding = await prisma.findingReport.findUnique({
      where: { Id: id },
      include: { Report: true, Finder: true },
    });

    if (!finding) {
      return res.status(404).json({ Message: 'Pengajuan temuan tidak ditemukan' });
    }
    if (finding.Status !== FindingStatus.PENDING) {
      return res.status(400).json({
        Message: 'Hanya pengajuan temuan berstatus PENDING yang dapat diputuskan',
      });
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      // Compare-and-set prevents concurrent admins from overwriting one another's
      // APPROVED/REJECTED decision after both have read the same PENDING row.
      const decision = await tx.findingReport.updateMany({
        where: { Id: id, Status: FindingStatus.PENDING },
        data: {
          Status: Status as FindingStatus,
          DecidedById: admin.Id,
          DecidedAt: now,
          DecisionNote,
        },
      });
      if (decision.count !== 1) {
        throw new BadRequestError('Pengajuan temuan sudah diputuskan oleh admin lain');
      }

      // Approving a finding moves report to MATCHED (never RETURNED before actual handover)
      if (Status === 'APPROVED' && finding.Report?.Status === ReportStatus.OPEN) {
        await tx.report.update({
          where: { Id: finding.ReportId },
          data: { Status: ReportStatus.MATCHED },
        });
      }

      await tx.auditLog.create({
        data: {
          ActorId: admin.Id,
          EntityType: 'FindingReport',
          EntityId: id,
          Action: 'DECIDE_FINDING',
          Details: JSON.stringify({
            Status,
            DecisionNote,
            ReportId: finding.ReportId,
            ReportTitle: finding.Report?.Title ?? '',
          }),
        },
      });

      const updatedFinding = await tx.findingReport.findUnique({
        where: { Id: id },
        include: {
          Report: true,
          Finder: true,
          Decider: true,
          Handovers: { include: { Admin: true }, orderBy: { HandedOverAt: 'desc' } },
        },
      });
      if (!updatedFinding) {
        throw new BadRequestError('Pengajuan temuan tidak ditemukan setelah keputusan diproses');
      }
      return updatedFinding;
    });

    const isApproved = Status === 'APPROVED';
    const reportTitle = finding.Report?.Title ?? 'laporan barang hilang';

    await notificationService.createNotifications([
      {
        UserId: finding.FinderId,
        Type: isApproved ? 'FINDING_APPROVED' : 'FINDING_REJECTED',
        Title: isApproved
          ? 'Pengajuan Temuan Anda Disetujui'
          : 'Pengajuan Temuan Anda Ditolak',
        Message: isApproved
          ? `Informasi penemuan Anda untuk "${reportTitle}" telah disetujui moderator. Silakan ikuti arahan admin untuk proses serah terima.`
          : `Pengajuan penemuan Anda untuk "${reportTitle}" ditolak. Catatan: ${DecisionNote}`,
        Link: `/reports/${finding.ReportId}`,
        EntityType: 'FindingReport',
        EntityId: finding.Id,
        EventKey: `finding-decision:${finding.Id}:${Status}:finder`,
      },
      {
        UserId: finding.Report.ReporterId,
        Type: isApproved ? 'FINDING_APPROVED' : 'FINDING_REJECTED',
        Title: isApproved
          ? 'Penemuan Barang Anda Telah Diverifikasi'
          : 'Pembaruan Pemeriksaan Temuan',
        Message: isApproved
          ? `Moderator telah memverifikasi laporan penemuan untuk "${reportTitle}". Silakan koordinasikan pengambilan barang melalui administrator kampus.`
          : `Salah satu pengajuan penemuan pada laporan "${reportTitle}" tidak memenuhi verifikasi moderator.`,
        Link: `/reports/${finding.ReportId}`,
        EntityType: 'FindingReport',
        EntityId: finding.Id,
        EventKey: `finding-decision:${finding.Id}:${Status}:owner`,
      },
    ]);

    res.json(await toAdminFindingSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const recordFindingHandover = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = req.user!;
    const { id: findingId } = req.params;
    const data = findingHandoverSchema.parse(req.body);

    const finding = await prisma.findingReport.findUnique({
      where: { Id: findingId },
      include: { Report: true, Finder: true },
    });

    if (!finding) {
      return res.status(404).json({ Message: 'Pengajuan temuan tidak ditemukan' });
    }
    if (finding.Status !== FindingStatus.APPROVED) {
      return res.status(400).json({
        Message: 'Pengajuan temuan harus disetujui terlebih dahulu sebelum mencatat serah terima',
      });
    }

    const validStatuses: ReportStatus[] = [
      ReportStatus.OPEN,
      ReportStatus.MATCHED,
      ReportStatus.CLAIMED,
    ];
    if (!finding.Report || !validStatuses.includes(finding.Report.Status as ReportStatus)) {
      return res.status(400).json({
        Message: 'Status laporan tidak valid untuk pencatatan serah terima',
      });
    }

    const now = new Date();
    const handover = await prisma.$transaction(async (tx) => {
      // Claim the approved finding exactly once. A concurrent admin request will
      // observe count=0 after the first transaction changes the status.
      const completedFinding = await tx.findingReport.updateMany({
        where: { Id: finding.Id, Status: FindingStatus.APPROVED },
        data: { Status: FindingStatus.COMPLETED },
      });
      if (completedFinding.count !== 1) {
        throw new BadRequestError('Pengajuan temuan sudah diproses atau statusnya telah berubah');
      }

      // Also guard the report transition inside the same transaction so a concurrent
      // claim/handover cannot be overwritten with RETURNED.
      const returnedReport = await tx.report.updateMany({
        where: { Id: finding.ReportId, Status: { in: validStatuses } },
        data: { Status: ReportStatus.RETURNED },
      });
      if (returnedReport.count !== 1) {
        throw new BadRequestError('Status laporan telah berubah; serah terima perlu ditinjau ulang');
      }

      const createdHandover = await tx.handover.create({
        data: {
          ReportId: finding.ReportId,
          FindingId: finding.Id,
          AdminId: admin.Id,
          RecipientName: data.RecipientName,
          HandoverLocation: data.HandoverLocation,
          HandedOverAt: now,
          Note: data.Note ?? null,
        },
        include: { Admin: true },
      });

      await tx.auditLog.create({
        data: {
          ActorId: admin.Id,
          EntityType: 'Handover',
          EntityId: createdHandover.Id,
          Action: 'RECORD_FINDING_HANDOVER',
          Details: JSON.stringify({
            ReportId: finding.ReportId,
            FindingId: finding.Id,
            ReportTitle: finding.Report.Title,
            RecipientName: data.RecipientName,
            HandoverLocation: data.HandoverLocation,
          }),
        },
      });

      return createdHandover;
    });

    const reportTitle = finding.Report.Title;
    await notificationService.createNotifications([
      {
        UserId: finding.Report.ReporterId,
        Type: 'HANDOVER_COMPLETED',
        Title: 'Pengembalian Barang Telah Dicatat',
        Message: `Serah terima untuk barang "${reportTitle}" telah dicatat oleh administrator dan status laporan kini RETURNED.`,
        Link: `/reports/${finding.ReportId}`,
        EntityType: 'Handover',
        EntityId: handover.Id,
        EventKey: `handover-completed:${handover.Id}:owner`,
      },
      {
        UserId: finding.FinderId,
        Type: 'HANDOVER_COMPLETED',
        Title: 'Terima Kasih, Barang Telah Dikembalikan',
        Message: `Serah terima barang "${reportTitle}" yang Anda bantu temukan telah selesai dicatat oleh administrator.`,
        Link: `/reports/${finding.ReportId}`,
        EntityType: 'Handover',
        EntityId: handover.Id,
        EventKey: `handover-completed:${handover.Id}:finder`,
      },
    ]);

    res.status(201).json({
      Id: handover.Id,
      ReportId: handover.ReportId,
      FindingId: handover.FindingId,
      AdminId: handover.AdminId,
      AdminName: handover.Admin?.Name ?? '',
      RecipientName: handover.RecipientName,
      HandoverLocation: handover.HandoverLocation,
      HandedOverAt: handover.HandedOverAt.toISOString(),
      Note: handover.Note,
      CreatedAt: handover.CreatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
};
