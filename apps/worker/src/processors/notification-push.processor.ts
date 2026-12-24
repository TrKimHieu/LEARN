import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@learn/db';
import type {
  AiJobFinishedPayload,
  CourseNotificationPayload,
  NotificationPayload,
  NotificationType,
  ReviewDuePayload,
} from '@learn/contracts';
import { env } from '../environment';

export interface NotificationPushJobData {
  notificationIds: string[];
}

type PushType = NotificationType;
type PushPayload = NotificationPayload;
export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { url: string };
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100;

/** Câu chữ AI_JOB_FINISHED: khoá học/thẻ nháp xong thì mở đúng màn, lỗi thì mở hộp thông báo. */
function aiJobMessage(p: AiJobFinishedPayload): Omit<PushMessage, 'to'> {
  const ok = p.status === 'SUCCEEDED';
  if (p.kind === 'FLASHCARDS') {
    return ok
      ? {
          title: 'Thẻ ghi nhớ đã sẵn sàng',
          body: 'Mở để duyệt thẻ AI vừa tạo.',
          data: { url: '/flashcards-drafts' },
        }
      : {
          title: 'Tạo thẻ không thành công',
          body: 'Thử lại hoặc chọn nguồn khác.',
          data: { url: '/notifications' },
        };
  }
  return ok
    ? {
        title: 'Khoá học đã sẵn sàng',
        body: 'Bài học AI tạo đã xong, vào học thôi.',
        data: { url: p.courseId ? `/course/${p.courseId}` : '/notifications' },
      }
    : {
        title: 'Tạo khoá học không thành công',
        body: 'Mở khoá học để thử lại.',
        data: { url: p.courseId ? `/course/${p.courseId}` : '/notifications' },
      };
}

/** Câu chữ push cho từng loại thông báo. `data.url` là route app mở khi bấm. */
export function buildPushMessages(
  rows: Array<{ token: string; type: PushType; payload: PushPayload }>,
): PushMessage[] {
  return rows.map(({ token, type, payload }) => {
    const p = payload as CourseNotificationPayload;
    switch (type) {
      case 'AI_JOB_FINISHED':
        return { to: token, ...aiJobMessage(payload as AiJobFinishedPayload) };
      case 'REVIEW_DUE':
        return {
          to: token,
          title: 'Đến giờ ôn thẻ',
          body: `${(payload as ReviewDuePayload).dueCount} thẻ đang chờ bạn ôn hôm nay.`,
          data: { url: '/deck-review' },
        };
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
  deps: {
    fetchFn?: typeof fetch;
    removeTokens: (tokens: string[]) => Promise<unknown>;
    warn?: (message: string) => void;
  },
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
    // Thiếu khoá FCM/APNs trên EAS thì Expo vẫn trả HTTP 200: không ghi ra thì push mất mà không ai biết.
    const refused = data.flatMap((d) =>
      d.status === 'error' && d.details?.error !== 'DeviceNotRegistered'
        ? [d.details?.error ?? 'không rõ lý do']
        : [],
    );
    if (refused.length)
      deps.warn?.(`Expo từ chối ${refused.length} push: ${[...new Set(refused)].join(', ')}`);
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
      warn: (message) => this.logger.warn(message),
    });
    this.logger.log(`Đã gửi ${rows.length} push cho ${notifications.length} thông báo.`);
  }
}
