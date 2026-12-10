import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { z } from 'zod';
import { ReportType, ReportStatus, ClaimStatus } from '@campusfind/shared';
import { storageService } from '../services/storage.service';

// ── helpers ──────────────────────────────────────────────────────────────────

async function toReportSummary(r: any) {
  const resolvedImages = r.Images
    ? await Promise.all(
        r.Images.map(async (img: any) => ({
          Id: img.Id,
          FileName: img.FileName,
          FilePath: img.FilePath,
          MimeType: img.MimeType,
          SortOrder: img.SortOrder,
          CreatedAt:
            img.CreatedAt instanceof Date
              ? img.CreatedAt.toISOString()
              : img.CreatedAt,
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
    ReporterName: r.Reporter
      ? r.Reporter.Name.split(' ')[0] + ' ' + (r.Reporter.Name.split(' ')[1]?.[0] ?? '') + '.'
      : '',
    ImageUrl: resolvedImages?.[0]?.ImageUrl,
    Images: resolvedImages,
  };
}

function toClaimSummary(c: any) {
  return {
    Id: c.Id,
    ReportId: c.ReportId,
    ReportTitle: c.Report?.Title ?? '',
    ClaimantId: c.ClaimantId,
    ClaimantName: c.Claimant?.Name ?? '',
    ProofAnswer: c.ProofAnswer,
    OwnershipDescription: c.OwnershipDescription,
    ContactPhone: c.ContactPhone,
    Status: c.Status,
    DecisionNote: c.DecisionNote ?? null,
    DecidedAt: c.DecidedAt?.toISOString() ?? null,
    CreatedAt: c.CreatedAt.toISOString(),
    UpdatedAt: c.UpdatedAt.toISOString(),
  };
}

// ── schemas ───────────────────────────────────────────────────────────────────

const createReportSchema = z.object({
  Title: z.string().min(1, 'Judul diperlukan'),
  Type: z.nativeEnum(ReportType),
  CategoryId: z.string().min(1, 'Kategori diperlukan'),
  Brand: z.string().optional(),
  Color: z.string().optional(),
  Description: z.string().min(1, 'Deskripsi diperlukan').max(1000),
  Location: z.string().min(1, 'Lokasi diperlukan'),
  EventAt: z.string().min(1, 'Tanggal kejadian diperlukan'),
});

const updateReportSchema = z.object({
  Title: z.string().min(1).optional(),
  CategoryId: z.string().optional(),
  Brand: z.string().optional(),
  Color: z.string().optional(),
  Description: z.string().min(1).max(1000).optional(),
  Location: z.string().optional(),
  EventAt: z.string().optional(),
});

function parseRemoveImageIds(
  raw: unknown
): { ok: true; ids: string[] } | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, ids: [] };
  }

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, message: 'Format RemoveImageIds tidak valid.' };
    }
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, message: 'Format RemoveImageIds harus berupa daftar ID foto.' };
  }

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of parsed) {
    if (typeof item !== 'string' || item.trim() === '') {
      return { ok: false, message: 'ID foto yang akan dihapus tidak valid.' };
    }
    const normalized = item.trim();
    if (seen.has(normalized)) {
      return { ok: false, message: 'Daftar ID foto yang akan dihapus mengandung duplikat.' };
    }
    seen.add(normalized);
    ids.push(normalized);
  }

  return { ok: true, ids };
}

const claimSchema = z.object({
  ProofAnswer: z.string().min(1, 'Jawaban bukti diperlukan'),
  OwnershipDescription: z.string().min(1, 'Deskripsi kepemilikan diperlukan'),
  ContactPhone: z.string().min(1, 'Nomor telepon diperlukan'),
});

// ── controllers ───────────────────────────────────────────────────────────────

import { reportService } from '../services/report.service';

export const createReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const data = createReportSchema.parse(req.body);
    const files = (req.files as Express.Multer.File[]) ?? [];

    // Periksa duplikasi laporan identik dalam 5 menit terakhir sebelum upload foto ke Storage
    await reportService.assertNoRecentDuplicate(user.Id, data.Title, data.Location, data.Type);

    const uploadedImages =
      files.length > 0
        ? await storageService.uploadReportImages(
            files.map((f) => ({
              originalname: f.originalname,
              mimetype: f.mimetype,
              buffer: f.buffer,
            }))
          )
        : [];

    let report;
    try {
      report = await reportService.createReport(user.Id, {
        ...data,
        Images: uploadedImages.map((img, i) => ({
          FileName: img.FileName,
          FilePath: img.FilePath,
          MimeType: img.MimeType,
          SortOrder: i,
        })),
      } as any);
    } catch (createErr) {
      if (uploadedImages.length > 0) {
        await storageService.deleteReportImages(uploadedImages);
      }
      throw createErr;
    }

    res.status(201).json(await toReportSummary(report));
  } catch (err) {
    next(err);
  }
};

export const updateReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const data = updateReportSchema.parse(req.body);
    const removeIdsResult = parseRemoveImageIds(req.body?.RemoveImageIds);
    if (!removeIdsResult.ok) {
      return res.status(400).json({ Message: removeIdsResult.message });
    }
    const removeImageIds = removeIdsResult.ids;
    const files = (req.files as Express.Multer.File[]) ?? [];

    const report = await prisma.report.findUnique({
      where: { Id: id },
      include: { Images: { orderBy: { SortOrder: 'asc' } } },
    });
    if (!report) return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    if (report.ReporterId !== user.Id)
      return res.status(403).json({ Message: 'Tidak diizinkan' });
    if (![ReportStatus.PENDING, ReportStatus.OPEN].includes(report.Status as ReportStatus))
      return res.status(400).json({ Message: 'Laporan tidak dapat diedit pada status ini' });

    const existingImages = report.Images ?? [];
    const existingById = new Map(existingImages.map((img) => [img.Id, img]));
    const imagesToRemove: typeof existingImages = [];

    for (const imgId of removeImageIds) {
      const target = existingById.get(imgId);
      if (!target) {
        return res.status(400).json({
          Message: 'ID foto tidak ditemukan pada laporan ini.',
        });
      }
      imagesToRemove.push(target);
    }

    const removeIdSet = new Set(removeImageIds);
    const keptImages = existingImages.filter((img) => !removeIdSet.has(img.Id));

    if (keptImages.length + files.length > 3) {
      return res.status(400).json({ Message: 'Maksimal 3 foto per laporan.' });
    }

    const uploadedImages =
      files.length > 0
        ? await storageService.uploadReportImages(
            files.map((f) => ({
              originalname: f.originalname,
              mimetype: f.mimetype,
              buffer: f.buffer,
            }))
          )
        : [];

    let updated;
    try {
      updated = await prisma.$transaction(async (tx) => {
        if (removeImageIds.length > 0) {
          await tx.reportImage.deleteMany({
            where: { Id: { in: removeImageIds }, ReportId: id },
          });
        }

        for (let i = 0; i < keptImages.length; i++) {
          if (keptImages[i].SortOrder !== i) {
            await tx.reportImage.update({
              where: { Id: keptImages[i].Id },
              data: { SortOrder: i },
            });
          }
        }

        return tx.report.update({
          where: { Id: id },
          data: {
            ...data,
            EventAt: data.EventAt ? new Date(data.EventAt) : undefined,
            ...(uploadedImages.length > 0
              ? {
                  Images: {
                    create: uploadedImages.map((img, i) => ({
                      FileName: img.FileName,
                      FilePath: img.FilePath,
                      MimeType: img.MimeType,
                      SortOrder: keptImages.length + i,
                    })),
                  },
                }
              : {}),
          },
          include: {
            Category: true,
            Images: { orderBy: { SortOrder: 'asc' } },
            Reporter: true,
          },
        });
      });
    } catch (updateErr) {
      if (uploadedImages.length > 0) {
        try {
          await storageService.deleteReportImages(uploadedImages);
        } catch (cleanupErr) {
          console.error('[updateReport] Failed to clean up newly uploaded orphan images:', {
            reportId: id,
            filePaths: uploadedImages.map((img) => img.FilePath),
            error: cleanupErr,
          });
        }
      }
      throw updateErr;
    }

    if (imagesToRemove.length > 0) {
      try {
        await storageService.deleteReportImages(imagesToRemove);
      } catch (storageErr) {
        console.error(
          '[updateReport] Failed to delete removed report images from storage after DB commit:',
          {
            reportId: id,
            imageIds: removeImageIds,
            filePaths: imagesToRemove.map((img) => img.FilePath),
            error: storageErr,
          }
        );
      }
    }

    res.json(await toReportSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const deleteReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    const report = await prisma.report.findUnique({
      where: { Id: id },
      include: { Images: true },
    });
    if (!report) return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    if (report.ReporterId !== user.Id)
      return res.status(403).json({ Message: 'Tidak diizinkan' });
    if (![ReportStatus.PENDING, ReportStatus.OPEN].includes(report.Status as ReportStatus))
      return res.status(400).json({ Message: 'Laporan tidak dapat dihapus pada status ini' });

    // Validasi dependensi relasi Claim dan Handover
    const existingClaim = await prisma.claim.findFirst({ where: { ReportId: id } });
    if (existingClaim) {
      return res.status(400).json({ Message: 'Laporan tidak dapat dihapus karena sudah memiliki klaim terkait' });
    }

    const existingHandover = await prisma.handover.findFirst({ where: { ReportId: id } });
    if (existingHandover) {
      return res.status(400).json({ Message: 'Laporan tidak dapat dihapus karena memiliki riwayat serah terima' });
    }

    await prisma.$transaction([
      prisma.reportImage.deleteMany({ where: { ReportId: id } }),
      prisma.report.delete({ where: { Id: id } }),
    ]);

    if (report.Images && report.Images.length > 0) {
      await storageService.deleteReportImages(report.Images);
    }

    res.json({ Message: 'Laporan berhasil dihapus' });
  } catch (err) {
    next(err);
  }
};

export const markFound = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    const report = await prisma.report.findUnique({ where: { Id: id } });
    if (!report) return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    if (report.ReporterId !== user.Id)
      return res.status(403).json({ Message: 'Tidak diizinkan' });
    if (report.Type !== ReportType.LOST || report.Status !== ReportStatus.OPEN)
      return res.status(400).json({ Message: 'Hanya laporan barang hilang yang terbuka yang dapat ditandai' });

    const updated = await prisma.report.update({
      where: { Id: id },
      data: { Status: ReportStatus.MATCHED },
      include: { Category: true, Images: true, Reporter: true },
    });

    res.json(await toReportSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const submitClaim = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id: reportId } = req.params;
    const data = claimSchema.parse(req.body);

    const report = await prisma.report.findUnique({ where: { Id: reportId } });
    if (!report) return res.status(404).json({ Message: 'Laporan tidak ditemukan' });
    if (report.ReporterId === user.Id)
      return res.status(400).json({ Message: 'Tidak dapat mengklaim laporan sendiri' });
    if (report.Type !== ReportType.FOUND || report.Status !== ReportStatus.OPEN)
      return res.status(400).json({ Message: 'Hanya laporan barang ditemukan yang terbuka yang dapat diklaim' });

    const blockingClaim = await prisma.claim.findFirst({
      where: {
        ReportId: reportId,
        ClaimantId: user.Id,
        Status: { in: [ClaimStatus.PENDING, ClaimStatus.APPROVED, ClaimStatus.COMPLETED] },
      },
    });
    if (blockingClaim) {
      if (blockingClaim.Status === ClaimStatus.COMPLETED) {
        return res.status(400).json({
          Message: 'Klaim untuk laporan ini sudah selesai dan tidak dapat diajukan ulang',
        });
      }
      return res.status(400).json({ Message: 'Anda sudah memiliki klaim aktif untuk laporan ini' });
    }

    let claim;
    try {
      claim = await prisma.claim.create({
        data: {
          ReportId: reportId,
          ClaimantId: user.Id,
          ProofAnswer: data.ProofAnswer,
          OwnershipDescription: data.OwnershipDescription,
          ContactPhone: data.ContactPhone,
        },
        include: { Report: true, Claimant: true },
      });
    } catch (createErr: any) {
      if (createErr?.code === 'P2002') {
        return res.status(400).json({
          Message: 'Anda sudah memiliki klaim aktif untuk laporan ini',
        });
      }
      throw createErr;
    }

    res.status(201).json(toClaimSummary(claim));
  } catch (err) {
    next(err);
  }
};

export const cancelClaim = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    const claim = await prisma.claim.findUnique({ where: { Id: id }, include: { Report: true } });
    if (!claim) return res.status(404).json({ Message: 'Klaim tidak ditemukan' });
    if (claim.ClaimantId !== user.Id)
      return res.status(403).json({ Message: 'Tidak diizinkan' });
    if (claim.Status !== ClaimStatus.PENDING)
      return res.status(400).json({ Message: 'Hanya klaim yang menunggu yang dapat dibatalkan' });

    const updated = await prisma.claim.update({
      where: { Id: id },
      data: { Status: ClaimStatus.CANCELLED },
      include: { Report: true, Claimant: true },
    });

    res.json(toClaimSummary(updated));
  } catch (err) {
    next(err);
  }
};

export const myReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const reports = await prisma.report.findMany({
      where: { ReporterId: user.Id },
      include: { Category: true, Images: { take: 1 }, Reporter: true },
      orderBy: { CreatedAt: 'desc' },
    });
    res.json(await Promise.all(reports.map(toReportSummary)));
  } catch (err) {
    next(err);
  }
};

export const myClaims = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const claims = await prisma.claim.findMany({
      where: { ClaimantId: user.Id },
      include: { Report: true, Claimant: true },
      orderBy: { CreatedAt: 'desc' },
    });
    res.json(claims.map(toClaimSummary));
  } catch (err) {
    next(err);
  }
};

export const myDashboard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;

    const [reports, claims, returnedCount] = await Promise.all([
      prisma.report.findMany({
        where: { ReporterId: user.Id },
        include: { Category: true, Images: { take: 1 }, Reporter: true },
        orderBy: { UpdatedAt: 'desc' },
        take: 5,
      }),
      prisma.claim.findMany({
        where: { ClaimantId: user.Id },
        include: { Report: true, Claimant: true },
        orderBy: { UpdatedAt: 'desc' },
        take: 5,
      }),
      prisma.report.count({
        where: { ReporterId: user.Id, Status: ReportStatus.RETURNED },
      }),
    ]);

    const allReportsCount = await prisma.report.count({ where: { ReporterId: user.Id } });
    const activeClaimsCount = await prisma.claim.count({
      where: { ClaimantId: user.Id, Status: { in: [ClaimStatus.PENDING, ClaimStatus.APPROVED] } },
    });

    res.json({
      MyReports: await Promise.all(reports.map(toReportSummary)),
      MyClaims: claims.map(toClaimSummary),
      Summary: {
        MyReportsCount: allReportsCount,
        ActiveClaimsCount: activeClaimsCount,
        ReturnedItemsCount: returnedCount,
      },
    });
  } catch (err) {
    next(err);
  }
};
