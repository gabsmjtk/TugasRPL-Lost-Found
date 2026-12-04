import { prisma } from '../utils/prisma';
import { ClaimStatus, ReportStatus } from '@campusfind/shared';
import { BadRequestError, NotFoundError } from '../utils/errors';

export interface DecideClaimDTO {
  Status: 'APPROVED' | 'REJECTED';
  DecisionNote: string;
}

export interface RecordHandoverDTO {
  ReportId: string;
  ClaimId: string;
  RecipientName: string;
  HandoverLocation: string;
  Note?: string;
}

export class HandoverService {
  // US-04 AC 1: Proses klaim barang & perubahan status laporan menjadi CLAIMED
  async decideClaim(adminId: string, claimId: string, data: DecideClaimDTO) {
    if (!['APPROVED', 'REJECTED'].includes(data.Status)) {
      throw new BadRequestError('Status keputusan tidak valid');
    }
    if (!data.DecisionNote || !data.DecisionNote.trim()) {
      throw new BadRequestError('Catatan keputusan diperlukan');
    }

    const claim = await prisma.claim.findUnique({
      where: { Id: claimId },
      include: { Report: true },
    });

    if (!claim) {
      throw new NotFoundError('Klaim tidak ditemukan');
    }

    if (claim.Status !== ClaimStatus.PENDING) {
      throw new BadRequestError('Hanya klaim pending yang dapat diputuskan');
    }

    // Compare-and-set the PENDING status inside a transaction. This prevents two
    // admins from overwriting one another's APPROVED/REJECTED decision.
    return prisma.$transaction(async (tx) => {
      const decision = await tx.claim.updateMany({
        where: { Id: claimId, Status: ClaimStatus.PENDING },
        data: {
          Status: data.Status as ClaimStatus,
          DecisionNote: data.DecisionNote,
          DecidedById: adminId,
          DecidedAt: new Date(),
        },
      });
      if (decision.count !== 1) {
        throw new BadRequestError('Klaim sudah diputuskan oleh admin lain');
      }

      // Only one claim can win the report-level OPEN -> CLAIMED transition.
      if (data.Status === 'APPROVED') {
        const reportUpdate = await tx.report.updateMany({
          where: { Id: claim.ReportId, Status: ReportStatus.OPEN },
          data: { Status: ReportStatus.CLAIMED },
        });
        if (reportUpdate.count !== 1) {
          throw new BadRequestError('Laporan sudah diproses melalui klaim lain atau statusnya berubah');
        }
      }

      const updatedClaim = await tx.claim.findUnique({
        where: { Id: claimId },
        include: { Report: true, Claimant: true },
      });
      if (!updatedClaim) {
        throw new NotFoundError('Klaim tidak ditemukan setelah keputusan diproses');
      }
      return updatedClaim;
    });
  }

  // US-04 AC 2: Proses handover barang (Hanya laporan dengan status valid yang dapat diproses handover-nya)
  async recordHandover(adminId: string, data: RecordHandoverDTO) {
    if (!data.ReportId || !data.ClaimId || !data.RecipientName || !data.HandoverLocation) {
      throw new BadRequestError('Data handover tidak lengkap');
    }

    const claim = await prisma.claim.findUnique({
      where: { Id: data.ClaimId },
    });

    if (!claim) {
      throw new NotFoundError('Klaim tidak ditemukan');
    }

    // Validasi integritas: pastikan claim adalah milik report yang dikirimkan
    if (claim.ReportId !== data.ReportId) {
      throw new BadRequestError('Klaim tidak cocok dengan laporan yang diserahkan');
    }

    if (claim.Status !== ClaimStatus.APPROVED) {
      throw new BadRequestError('Klaim harus disetujui terlebih dahulu');
    }

    const report = await prisma.report.findUnique({
      where: { Id: data.ReportId },
    });

    if (!report) {
      throw new NotFoundError('Laporan tidak ditemukan');
    }

    // US-04 AC 2: Validasi status laporan. Hanya status valid (misal: CLAIMED, OPEN, MATCHED) yang dapat diproses.
    const validReportStatuses: ReportStatus[] = [
      ReportStatus.CLAIMED,
      ReportStatus.OPEN,
      ReportStatus.MATCHED,
    ];

    if (!validReportStatuses.includes(report.Status as ReportStatus)) {
      throw new BadRequestError('Status laporan tidak valid untuk diproses handover');
    }

    // Compare-and-set both records inside one transaction. A second handover
    // request will fail if either the claim or report has already transitioned.
    return prisma.$transaction(async (tx) => {
      const completedClaim = await tx.claim.updateMany({
        where: { Id: data.ClaimId, Status: ClaimStatus.APPROVED },
        data: { Status: ClaimStatus.COMPLETED },
      });
      if (completedClaim.count !== 1) {
        throw new BadRequestError('Klaim sudah diproses atau statusnya telah berubah');
      }

      const returnedReport = await tx.report.updateMany({
        where: {
          Id: data.ReportId,
          Status: { in: validReportStatuses },
        },
        data: { Status: ReportStatus.RETURNED },
      });
      if (returnedReport.count !== 1) {
        throw new BadRequestError('Laporan sudah dikembalikan atau statusnya telah berubah');
      }

      return tx.handover.create({
        data: {
          ReportId: data.ReportId,
          ClaimId: data.ClaimId,
          AdminId: adminId,
          RecipientName: data.RecipientName,
          HandoverLocation: data.HandoverLocation,
          HandedOverAt: new Date(),
          Note: data.Note ?? null,
        },
      });
    });
  }
}

export const handoverService = new HandoverService();
