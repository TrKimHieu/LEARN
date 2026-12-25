import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@learn/db';
import type {
  AiJobFinishedPayload,
  CourseNotificationPayload,
  NotificationPayload,
  NotificationType,
  ReviewDuePayload,
} from '@learn/contracts';
import { enqueueReceiptCheck } from '../common/notify';
import { env } from '../environment';

export interface NotificationPushJobData {
  notificationIds: string[];
}

/** Expo nhận push thì trả ticket; máy có nhận được hay không phải hỏi lại bằng mã này. */
export interface PushTicket {
  id: string;
  token: string;
}

export interface PushReceiptJobData {
  tickets: PushTicket[];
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
const EXPO_RECEIPT_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const BATCH = 100;
/** Expo cho hỏi tối đa 1000 mã một lần. */
const RECEIPT_BATCH = 1000;

const expoHeaders = () => ({
  'Content-Type': 'application/json',
  Accept: 'application/json',
  ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
});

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
 * (`DeviceNotRegistered`) bị xoá để không gửi mãi. Trả ticket của các push Expo đã nhận.
 */
export async function sendPush(
  messages: PushMessage[],
  deps: {
    fetchFn?: typeof fetch;
    removeTokens: (tokens: string[]) => Promise<unknown>;
    warn?: (message: string) => void;
  },
): Promise<PushTicket[]> {
  const fetchFn = deps.fetchFn ?? fetch;
  const tickets: PushTicket[] = [];
  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    const res = await fetchFn(EXPO_PUSH_URL, {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`Expo push HTTP ${res.status}`);
    const { data } = (await res.json()) as {
      data: Array<{ status: string; id?: string; details?: { error?: string } }>;
    };
    batch.forEach((m, j) => {
      const id = data[j]?.id;
      if (data[j]?.status === 'ok' && id) tickets.push({ id, token: m.to });
    });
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
  return tickets;
}

/**
 * Hỏi Expo xem Google/Apple đã nhận push chưa. Token máy đã gỡ app bị xoá, lỗi khác (sai khoá FCM,
 * tin quá lớn…) ghi ra log. Còn mã chưa có kết quả thì ném để BullMQ hỏi lại sau.
 */
export async function checkReceipts(
  tickets: PushTicket[],
  deps: {
    fetchFn?: typeof fetch;
    removeTokens: (tokens: string[]) => Promise<unknown>;
    warn: (message: string) => void;
  },
): Promise<number> {
  const fetchFn = deps.fetchFn ?? fetch;
  let ok = 0;
  let missing = 0;
  for (let i = 0; i < tickets.length; i += RECEIPT_BATCH) {
    const batch = tickets.slice(i, i + RECEIPT_BATCH);
    const res = await fetchFn(EXPO_RECEIPT_URL, {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify({ ids: batch.map((t) => t.id) }),
    });
    if (!res.ok) throw new Error(`Expo receipt HTTP ${res.status}`);
    const { data } = (await res.json()) as {
      data: Record<string, { status: string; message?: string; details?: { error?: string } }>;
    };
    const dead: string[] = [];
    for (const t of batch) {
      const receipt = data[t.id];
      if (!receipt) missing += 1;
      else if (receipt.status === 'ok') ok += 1;
      else if (receipt.details?.error === 'DeviceNotRegistered') dead.push(t.token);
      else deps.warn(`Push ${t.id} không tới máy: ${receipt.details?.error ?? receipt.message}`);
    }
    if (dead.length) await deps.removeTokens(dead);
  }
  if (missing > 0) throw new Error(`${missing}/${tickets.length} push chưa có receipt`);
  return ok;
}

const removeTokens = (dead: string[]) =>
  prisma.pushToken.deleteMany({ where: { token: { in: dead } } });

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
    const tickets = await sendPush(buildPushMessages(rows), {
      removeTokens,
      warn: (message) => this.logger.warn(message),
    });
    this.logger.log(`Đã gửi ${rows.length} push cho ${notifications.length} thông báo.`);
    // Push đã đi rồi: lỗi xếp hàng ở đây mà ném ra thì BullMQ gửi lại push lần hai.
    await enqueueReceiptCheck(tickets).catch((err) =>
      this.logger.warn(`Không hẹn được lượt kiểm receipt: ${String(err)}`),
    );
  }

  async receipts(data: PushReceiptJobData): Promise<void> {
    const ok = await checkReceipts(data.tickets, {
      removeTokens,
      warn: (message) => this.logger.warn(message),
    });
    this.logger.log(
      `Receipt: ${ok}/${data.tickets.length} push đã tới Google/Apple (${data.tickets.map((t) => t.id).join(', ')}).`,
    );
  }
}
