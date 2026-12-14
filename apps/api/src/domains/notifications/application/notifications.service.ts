import { Injectable } from '@nestjs/common';
import { newId, type Prisma } from '@learn/db';
import type {
  MarkNotificationsReadInput,
  NotificationList,
  NotificationPayload,
  NotificationType,
  RegisterPushTokenInput,
} from '@learn/contracts';
import { PrismaService, QueueService } from '../../../infra/services';

/** Hộp thông báo trong app + đẩy push qua worker (chia sẻ khoá học). */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  /** Ghi thông báo trong transaction của sự kiện gây ra nó; gọi `enqueuePush` sau khi commit. */
  async notify(
    tx: Prisma.TransactionClient,
    userIds: string[],
    type: NotificationType,
    payload: NotificationPayload,
  ): Promise<string[]> {
    const ids: string[] = [];
    for (const userId of userIds) {
      const id = newId();
      await tx.notification.create({ data: { id, userId, type, payload } });
      ids.push(id);
    }
    return ids;
  }

  /** Push gửi ngoài request: lỗi mạng tới Expo không làm hỏng thao tác của người dùng. */
  async enqueuePush(notificationIds: string[]): Promise<void> {
    if (notificationIds.length === 0) return;
    await this.queue.notificationPush.add(
      'push',
      { notificationIds },
      { attempts: 5, backoff: { type: 'exponential', delay: 30_000 }, removeOnComplete: true },
    );
  }

  async list(userId: string, limit = 30): Promise<NotificationList> {
    const db = this.prisma.client;
    const [rows, unread] = await Promise.all([
      db.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit }),
      db.notification.count({ where: { userId, readAt: null } }),
    ]);
    return {
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        payload: n.payload as NotificationPayload,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
      })),
      unread,
    };
  }

  async markRead(userId: string, input: MarkNotificationsReadInput): Promise<{ ok: true }> {
    const where =
      'all' in input ? { userId, readAt: null } : { userId, id: { in: input.ids }, readAt: null };
    await this.prisma.client.notification.updateMany({ where, data: { readAt: new Date() } });
    return { ok: true };
  }

  /** Token thuộc thiết bị: đăng nhập tài khoản khác trên cùng máy thì token chuyển sang người mới. */
  async registerPushToken(userId: string, input: RegisterPushTokenInput): Promise<{ ok: true }> {
    const db = this.prisma.client;
    await db.pushToken.upsert({
      where: { token: input.token },
      create: { id: newId(), userId, token: input.token, platform: input.platform },
      update: { userId, platform: input.platform, lastSeenAt: new Date() },
    });
    // Múi giờ thiết bị mới nhất quyết định giờ nhắc ôn 19h địa phương.
    if (input.timezone) {
      await db.user.update({ where: { id: userId }, data: { timezone: input.timezone } });
    }
    return { ok: true };
  }

  async removePushToken(userId: string, token: string): Promise<{ ok: true }> {
    await this.prisma.client.pushToken.deleteMany({ where: { userId, token } });
    return { ok: true };
  }
}
