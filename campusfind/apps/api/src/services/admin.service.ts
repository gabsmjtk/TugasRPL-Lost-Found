import { prisma } from '../utils/prisma';
import { ReportStatus, Role } from '@campusfind/shared';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';
import { storageService } from './storage.service';

export const ALLOWED_REPORT_STATUS_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  [ReportStatus.PENDING]: [ReportStatus.OPEN, ReportStatus.REJECTED],
  [ReportStatus.OPEN]: [
    ReportStatus.MATCHED,
    ReportStatus.CLAIMED,
    ReportStatus.RETURNED,
    ReportStatus.REJECTED,
  ],
  [ReportStatus.MATCHED]: [ReportStatus.OPEN, ReportStatus.CLAIMED, ReportStatus.RETURNED],
  [ReportStatus.CLAIMED]: [ReportStatus.OPEN, ReportStatus.RETURNED],
  [ReportStatus.REJECTED]: [ReportStatus.OPEN],
  [ReportStatus.RETURNED]: [],
  [ReportStatus.ARCHIVED]: [ReportStatus.OPEN],
};

export class AdminService {
  // US-05 AC 2: Pengguna non-admin akan menerima error 403 Forbidden jika mencoba melakukan akses ini
  private validateAdmin(userRole?: string) {
    if (userRole !== Role.ADMIN && userRole !== 'ADMIN') {
      throw new ForbiddenError('Akses ditolak: Hanya admin yang diizinkan');
    }
  }

  // US-05 AC 1 & AC 2: Admin dapat mengubah status laporan
  async changeReportStatus(
    userRole: string | undefined,
    adminId: string,
    reportId: string,
    newStatus: ReportStatus,
    moderatorNote?: string
  ) {
    this.validateAdmin(userRole);

    if (newStatus === ReportStatus.ARCHIVED) {
      throw new BadRequestError('Status ARCHIVED tidak tersedia untuk perubahan status');
    }

    const validStatuses = Object.values(ReportStatus);
    if (!validStatuses.includes(newStatus)) {
      throw new BadRequestError('Status laporan tidak valid');
    }

    const report = await prisma.report.findUnique({
      where: { Id: reportId },
    });

    if (!report) {
      throw new NotFoundError('Laporan tidak ditemukan');
    }

    if (report.Status === newStatus) {
      throw new BadRequestError('Laporan sudah berada pada status tersebut');
    }

    const allowedTargets = ALLOWED_REPORT_STATUS_TRANSITIONS[report.Status as ReportStatus] ?? [];
    if (!allowedTargets.includes(newStatus)) {
      throw new BadRequestError(
        `Transisi status dari ${report.Status} ke ${newStatus} tidak diizinkan`
      );
    }

    const updated = await prisma.report.update({
      where: { Id: reportId },
      data: {
        Status: newStatus,
        ModeratorNote: moderatorNote !== undefined ? moderatorNote : report.ModeratorNote,
      },
      include: {
        Category: true,
        Images: true,
        Reporter: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        ActorId: adminId,
        EntityType: 'Report',
        EntityId: reportId,
        Action: 'CHANGE_STATUS',
        Details: JSON.stringify({
          PreviousStatus: report.Status,
          Status: newStatus,
          ModeratorNote: moderatorNote,
        }),
      },
    }).catch(() => null);

    return updated;
  }

  // US-05 AC 1 & AC 2: Admin dapat menghapus laporan
  async deleteReport(
    userRole: string | undefined,
    adminId: string,
    reportId: string
  ) {
    this.validateAdmin(userRole);

    const report = await prisma.report.findUnique({
      where: { Id: reportId },
      include: { Images: true },
    });

    if (!report) {
      throw new NotFoundError('Laporan tidak ditemukan');
    }

    const existingClaim = await prisma.claim.findFirst({ where: { ReportId: reportId } });
    if (existingClaim) {
      throw new BadRequestError('Laporan tidak dapat dihapus karena sudah memiliki klaim terkait');
    }

    const existingHandover = await prisma.handover.findFirst({ where: { ReportId: reportId } });
    if (existingHandover) {
      throw new BadRequestError('Laporan tidak dapat dihapus karena memiliki riwayat serah terima');
    }

    const findingModel = (prisma as any).findingReport;
    if (findingModel && typeof findingModel.findFirst === 'function') {
      const existingFinding = await findingModel.findFirst({ where: { ReportId: reportId } });
      if (existingFinding) {
        throw new BadRequestError(
          'Laporan tidak dapat dihapus karena memiliki pengajuan temuan terkait'
        );
      }
    }

    await prisma.$transaction([
      prisma.reportImage.deleteMany({
        where: { ReportId: reportId },
      }),
      prisma.report.delete({
        where: { Id: reportId },
      }),
      prisma.auditLog.create({
        data: {
          ActorId: adminId,
          EntityType: 'Report',
          EntityId: reportId,
          Action: 'DELETE_REPORT',
          Details: JSON.stringify({ ReportId: reportId, Title: report.Title }),
        },
      }),
    ]);

    if (report.Images && report.Images.length > 0) {
      await storageService.deleteReportImages(report.Images);
    }

    return { Message: 'Laporan berhasil dihapus oleh admin' };
  }
}

export const adminService = new AdminService();
