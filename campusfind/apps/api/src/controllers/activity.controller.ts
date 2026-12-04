import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { ReportStatus } from '@campusfind/shared';
import { notificationService } from '../services/notification.service';

export interface PublicActivityItem {
  Id: string;
  Category: 'REPORT_VERIFIED' | 'FINDING_REPORTED' | 'ITEM_RETURNED';
  Title: string;
  Message: string;
  ReportId: string | null;
  ReportTitle?: string | null;
  CategoryName?: string | null;
  Location?: string | null;
  ReportType?: 'LOST' | 'FOUND' | null;
  CreatedAt: string;
}

const PUBLIC_SAFE_ACTIONS = [
  'VERIFY',
  'SUBMIT_FINDING',
  'DECIDE_FINDING',
  'RECORD',
  'RECORD_FINDING_HANDOVER',
];

function safeParseDetails(raw: string | null | undefined): Record<string, any> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Transforms an internal AuditLog entry into a strictly sanitized public community activity.
 * Returns null for any internal, rejected, deleted, or sensitive activity.
 */
export function sanitizeAuditLogToPublicActivity(log: {
  Id: string;
  Action: string;
  EntityType: string;
  EntityId: string;
  Details?: string | null;
  CreatedAt: Date | string;
}): PublicActivityItem | null {
  const details = safeParseDetails(log.Details);
  const createdAt =
    log.CreatedAt instanceof Date ? log.CreatedAt.toISOString() : String(log.CreatedAt);
  const titleText =
    typeof details.ReportTitle === 'string' && details.ReportTitle.trim()
      ? details.ReportTitle.trim()
      : null;

  if (log.Action === 'VERIFY' && details.Status === 'OPEN') {
    const isFound = details.ReportType === 'FOUND';
    const label = isFound ? 'Laporan barang ditemukan telah diverifikasi' : 'Laporan barang hilang telah diverifikasi';
    return {
      Id: log.Id,
      Category: 'REPORT_VERIFIED',
      Title: label,
      Message: titleText ? `${label}: "${titleText}".` : `${label}.`,
      ReportId: details.ReportId || log.EntityId || null,
      CreatedAt: createdAt,
    };
  }

  if (log.Action === 'SUBMIT_FINDING') {
    return {
      Id: log.Id,
      Category: 'FINDING_REPORTED',
      Title: 'Pengguna melaporkan penemuan barang',
      Message: titleText
        ? `Seorang pengguna melaporkan informasi penemuan untuk "${titleText}".`
        : 'Seorang pengguna melaporkan informasi penemuan barang.',
      ReportId: details.ReportId || null,
      CreatedAt: createdAt,
    };
  }

  if (log.Action === 'DECIDE_FINDING' && details.Status === 'APPROVED') {
    return {
      Id: log.Id,
      Category: 'FINDING_REPORTED',
      Title: 'Penemuan barang telah diverifikasi',
      Message: titleText
        ? `Informasi penemuan untuk "${titleText}" telah diverifikasi oleh moderator.`
        : 'Informasi penemuan barang telah diverifikasi oleh moderator.',
      ReportId: details.ReportId || null,
      CreatedAt: createdAt,
    };
  }

  if (log.Action === 'RECORD' || log.Action === 'RECORD_FINDING_HANDOVER') {
    return {
      Id: log.Id,
      Category: 'ITEM_RETURNED',
      Title: 'Barang berhasil dikembalikan kepada pemiliknya',
      Message: titleText
        ? `Barang "${titleText}" telah tercatat dikembalikan kepada pemiliknya.`
        : 'Barang telah tercatat dikembalikan kepada pemiliknya.',
      ReportId: details.ReportId || null,
      CreatedAt: createdAt,
    };
  }

  return null;
}

export const getPublicActivities = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Category, Limit = '30' } = req.query as Record<string, string>;
    const limit = Math.min(50, Math.max(1, parseInt(Limit, 10) || 30));

    const logs = await prisma.auditLog.findMany({
      where: { Action: { in: PUBLIC_SAFE_ACTIONS } },
      orderBy: { CreatedAt: 'desc' },
      take: limit * 2,
    });

    const sanitized = logs
      .map(sanitizeAuditLogToPublicActivity)
      .filter((item): item is PublicActivityItem => Boolean(item))
      .filter((item) => (!Category ? true : item.Category === Category))
      .slice(0, limit);

    // Enrich historical public activity records from their linked report. Older audit
    // entries may not contain ReportTitle, but EntityId / ReportId still identifies it.
    // Only fetch fields from reports that are currently visible on the public catalogue.
    const reportIds = Array.from(
      new Set(sanitized.map((item) => item.ReportId).filter((id): id is string => Boolean(id)))
    );
    const linkedReports = reportIds.length
      ? await prisma.report.findMany({
          where: {
            Id: { in: reportIds },
            Status: {
              in: [
                ReportStatus.OPEN,
                ReportStatus.MATCHED,
                ReportStatus.CLAIMED,
                ReportStatus.RETURNED,
              ],
            },
          },
          select: {
            Id: true,
            Title: true,
            Type: true,
            Location: true,
            Category: { select: { Name: true } },
          },
        })
      : [];
    const reportById = new Map<string, any>(
      linkedReports.map((report: any) => [report.Id, report] as [string, any])
    );

    const enriched = sanitized.map((item) => {
      const report = item.ReportId ? reportById.get(item.ReportId) : undefined;
      return {
        ...item,
        ReportTitle: report?.Title ?? item.ReportTitle ?? null,
        CategoryName: report?.Category?.Name ?? null,
        Location: report?.Location ?? null,
        ReportType: report?.Type ?? null,
      };
    });

    res.json({
      Data: enriched,
      Total: enriched.length,
    });
  } catch (err) {
    next(err);
  }
};

export const listAdminAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Action, EntityType, Search, Page = '1', PageSize = '20' } = req.query as Record<
      string,
      string
    >;
    const page = Math.max(1, parseInt(Page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(PageSize, 10) || 20));
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (Action) where.Action = Action;
    if (EntityType) where.EntityType = EntityType;
    if (Search && Search.trim()) {
      const keyword = Search.trim();
      where.OR = [
        { Action: { contains: keyword, mode: 'insensitive' } },
        { EntityType: { contains: keyword, mode: 'insensitive' } },
        { EntityId: { contains: keyword, mode: 'insensitive' } },
        { Details: { contains: keyword, mode: 'insensitive' } },
        { Actor: { Name: { contains: keyword, mode: 'insensitive' } } },
        { Actor: { Email: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          Actor: { select: { Id: true, Name: true, Email: true, Role: true } },
        },
        orderBy: { CreatedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({
      Data: logs.map((l: any) => ({
        Id: l.Id,
        ActorId: l.ActorId,
        ActorName: l.Actor?.Name ?? '',
        ActorEmail: l.Actor?.Email ?? '',
        ActorRole: l.Actor?.Role ?? '',
        EntityType: l.EntityType,
        EntityId: l.EntityId,
        Action: l.Action,
        Details: safeParseDetails(l.Details),
        RawDetails: l.Details ?? null,
        CreatedAt: l.CreatedAt instanceof Date ? l.CreatedAt.toISOString() : l.CreatedAt,
      })),
      Total: total,
      Page: page,
      PageSize: pageSize,
      TotalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    next(err);
  }
};

export const listMyNotifications = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const result = await notificationService.getUserNotifications(user.Id);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const result = await notificationService.markAsRead(user.Id, id);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

export const markAllNotificationsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const result = await notificationService.markAllAsRead(user.Id);
    res.json(result);
  } catch (err) {
    next(err);
  }
};
