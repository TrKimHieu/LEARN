import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@learn/db';
import { env } from '../environment';

export interface NotificationPushJobData {
  notificationIds: string[];
}

type PushType = 'COURSE_SHARED' | 'COURSE_DELETED' | 'COURSE_ACCESS_REMOVED';
interface PushPayload {
  courseId: string;
  courseTitle: string;
  actorName: string;
}
export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { url: string };
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;

/** Câu chữ push cho từng loại thông báo (chia sẻ khoá học). `data.url` là route app mở khi bấm. */
export function buildPushMessages(
  rows: Array<{ token: string; type: PushType; payload: PushPayload }>,
): PushMessage[] {
  return rows.map(({ token, type, payload: p }) => {
    switch (type) {
      case 'COURSE_SHARED':
        return {
          to: token,
          title: `${p.actorName} chia sẻ khoá học`,
          body: p.courseTitle,
          data: { url: `/course/${p.courseId}` },
        };
      case 'COURSE_DELETED':
        return {
          to: token,
          title: 'Khoá học đã bị xoá',
          body: `${p.actorName} đã xoá "${p.courseTitle}"`,
          data: { url: '/notifications' },
        };
      case 'COURSE_ACCESS_REMOVED':
        return {
          to: token,
          title: 'Bạn không còn truy cập khoá học',
          body: p.courseTitle,
          data: { url: '/notifications' },
        };
    }
  });
}

/**
 * Gửi qua Expo Push API theo lô. HTTP lỗi → ném để BullMQ thử lại; token máy đã gỡ app
 * (`DeviceNotRegistered`) bị xoá để không gửi mãi.
 */
export async function sendPush(
  messages: PushMessage[],
  deps: { fetchFn?: typeof fetch; removeTokens: (tokens: string[]) => Promise<unknown> },
): Promise<void> {
  const fetchFn = deps.fetchFn ?? fetch;
  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    const res = await fetchFn(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`Expo push HTTP ${res.status}`);
    const { data } = (await res.json()) as {
      data: Array<{ status: string; details?: { error?: string } }>;
    };
    const dead = batch
      .filter((_, j) => data[j]?.details?.error === 'DeviceNotRegistered')
      .map((m) => m.to);
    if (dead.length) await deps.removeTokens(dead);
  }
}

@Injectable()
export class NotificationPushProcessor {
  private readonly logger = new Logger(NotificationPushProcessor.name);

  async process(data: NotificationPushJobData): Promise<void> {
    const notifications = await prisma.notification.findMany({
      where: { id: { in: data.notificationIds } },
      select: { userId: true, type: true, payload: true },
    });
    if (notifications.length === 0) return;
    const tokens = await prisma.pushToken.findMany({
      where: { userId: { in: notifications.map((n) => n.userId) } },
      select: { userId: true, token: true },
    });
    const rows = notifications.flatMap((n) =>
      tokens
        .filter((t) => t.userId === n.userId)
        .map((t) => ({
          token: t.token,
          type: n.type as PushType,
          payload: n.payload as unknown as PushPayload,
        })),
    );
    if (rows.length === 0) return;
    await sendPush(buildPushMessages(rows), {
      removeTokens: (dead) => prisma.pushToken.deleteMany({ where: { token: { in: dead } } }),
    });
    this.logger.log(`Đã gửi ${rows.length} push cho ${notifications.length} thông báo.`);
  }
}
