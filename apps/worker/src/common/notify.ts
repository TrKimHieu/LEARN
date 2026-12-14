import { Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { prisma, newId, type Prisma } from '@learn/db';
import type { AiJobFinishedPayload } from '@learn/contracts';
import { env } from '../environment';

const logger = new Logger('Notify');
let queue: Queue | null = null;

/** Cùng hàng đợi `notification-push` mà API dùng (`NotificationsService.enqueuePush`). */
export async function enqueuePush(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  queue ??= new Queue('notification-push', { connection: { url: env.REDIS_URL } });
  await queue.add(
    'push',
    { notificationIds },
    { attempts: 5, backoff: { type: 'exponential', delay: 30_000 }, removeOnComplete: true },
  );
}

export async function closePushQueue(): Promise<void> {
  await queue?.close();
  queue = null;
}

/**
 * Báo người yêu cầu job AI đã xong/lỗi (hộp thông báo + push). Lỗi ở đây chỉ ghi log:
 * trạng thái job đã chốt, không để thông báo làm hỏng job.
 */
export async function notifyAiJobFinished(
  aiJobId: string,
  status: AiJobFinishedPayload['status'],
): Promise<void> {
  try {
    const job = await prisma.aIJob.findUnique({
      where: { id: aiJobId },
      select: { requestedById: true, courseId: true, type: true, inputParams: true },
    });
    if (!job) return;
    // Chương sinh nền sau chương đầu: người dùng đã được báo khi khoá học xong, không báo thêm.
    if ((job.inputParams as { background?: boolean } | null)?.background) return;
    const kind = job.type === 'GENERATE_FLASHCARDS' ? 'FLASHCARDS' : 'COURSE';
    // Thẻ nháp chưa thuộc bộ thẻ nào: deckId để trống, app mở màn duyệt thẻ nháp.
    const payload: AiJobFinishedPayload = { kind, status, courseId: job.courseId, deckId: null };
    const id = newId();
    await prisma.notification.create({
      data: {
        id,
        userId: job.requestedById,
        type: 'AI_JOB_FINISHED',
        payload: payload as Prisma.InputJsonValue,
      },
    });
    await enqueuePush([id]);
  } catch (err) {
    logger.warn(`Không tạo được thông báo cho AIJob ${aiJobId}: ${String(err)}`);
  }
}
