import { prisma } from '../utils/prisma';
import { Role } from '@campusfind/shared';
import { ForbiddenError, NotFoundError } from '../utils/errors';

export interface CreateNotificationInput {
  UserId: string;
  Type: string;
  Title: string;
  Message: string;
  Link?: string | null;
  EntityType?: string | null;
  EntityId?: string | null;
  EventKey?: string | null;
}

export class NotificationService {
  async createNotification(input: CreateNotificationInput) {
    if (!input.UserId) return null;

    const notificationModel = (prisma as any).notification;
    if (!notificationModel || typeof notificationModel.create !== 'function') {
      return null;
    }

    if (input.EventKey && typeof notificationModel.findFirst === 'function') {
      const existing = await notificationModel.findFirst({
        where: { UserId: input.UserId, EventKey: input.EventKey },
      });
      if (existing) {
        return existing;
      }
    }

    try {
      return await notificationModel.create({
        data: {
          UserId: input.UserId,
          Type: input.Type,
          Title: input.Title,
          Message: input.Message,
          Link: input.Link ?? null,
          EntityType: input.EntityType ?? null,
          EntityId: input.EntityId ?? null,
          EventKey: input.EventKey ?? null,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        return null;
      }
      console.error('[NotificationService] Failed to create notification:', err);
      return null;
    }
  }

  async createNotifications(inputs: CreateNotificationInput[]) {
    const deduped = new Map<string, CreateNotificationInput>();
    for (const item of inputs) {
      if (!item.UserId) continue;
      const key = `${item.UserId}::${item.EventKey || item.Type + ':' + (item.EntityId || '')}`;
      if (!deduped.has(key)) {
        deduped.set(key, item);
      }
    }
    return Promise.all(Array.from(deduped.values()).map((item) => this.createNotification(item)));
  }

  async notifyAdmins(payload: Omit<CreateNotificationInput, 'UserId'>) {
    const userModel = (prisma as any).user;
    if (!userModel || typeof userModel.findMany !== 'function') {
      return [];
    }

    const admins = await userModel.findMany({
      where: { Role: Role.ADMIN, IsActive: true },
      select: { Id: true },
    });

    if (!Array.isArray(admins) || admins.length === 0) return [];

    return this.createNotifications(
      admins.map((admin: { Id: string }) => ({
        ...payload,
        UserId: admin.Id,
      }))
    );
  }

  async getUserNotifications(userId: string, limit = 30) {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { UserId: userId },
        orderBy: { CreatedAt: 'desc' },
        take: Math.min(50, Math.max(1, limit)),
      }),
      prisma.notification.count({
        where: { UserId: userId, IsRead: false },
      }),
    ]);

    return {
      Data: items.map((n: any) => ({
        Id: n.Id,
        UserId: n.UserId,
        Type: n.Type,
        Title: n.Title,
        Message: n.Message,
        Link: n.Link ?? null,
        EntityType: n.EntityType ?? null,
        EntityId: n.EntityId ?? null,
        IsRead: n.IsRead,
        ReadAt: n.ReadAt ? new Date(n.ReadAt).toISOString() : null,
        CreatedAt: new Date(n.CreatedAt).toISOString(),
      })),
      UnreadCount: unreadCount,
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    const existing = await prisma.notification.findUnique({
      where: { Id: notificationId },
    });

    if (!existing) {
      throw new NotFoundError('Notifikasi tidak ditemukan');
    }

    if (existing.UserId !== userId) {
      throw new ForbiddenError('Anda tidak memiliki izin mengakses notifikasi ini');
    }

    if (existing.IsRead) {
      return {
        Id: existing.Id,
        IsRead: true,
        ReadAt: existing.ReadAt?.toISOString() ?? new Date().toISOString(),
      };
    }

    const updated = await prisma.notification.update({
      where: { Id: notificationId },
      data: { IsRead: true, ReadAt: new Date() },
    });

    return {
      Id: updated.Id,
      IsRead: updated.IsRead,
      ReadAt: updated.ReadAt?.toISOString() ?? null,
    };
  }

  async markAllAsRead(userId: string) {
    const result = await prisma.notification.updateMany({
      where: { UserId: userId, IsRead: false },
      data: { IsRead: true, ReadAt: new Date() },
    });

    return { UpdatedCount: result.count };
  }
}

export const notificationService = new NotificationService();
