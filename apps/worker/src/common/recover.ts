import { prisma } from '@learn/db';

const MESSAGE = 'Máy chủ khởi động lại khi đang xử lý. Vui lòng thử lại.';

/**
 * Gọi trước khi nhận job: thứ còn "đang chạy" lúc này là do lần chạy trước bị ngắt giữa chừng.
 * BullMQ có giao lại job thì processor cũng bỏ qua vì trạng thái không còn QUEUED/UPLOADED.
 * shortcut: giả định chỉ MỘT worker; chạy nhiều worker thì phải lọc theo thời gian hoặc chủ sở hữu.
 */
export async function failInterruptedWork(): Promise<void> {
  await prisma.aIJob.updateMany({
    where: { status: 'RUNNING' },
    data: {
      status: 'FAILED',
      finishedAt: new Date(),
      error: { code: 'WORKER_RESTARTED', message: MESSAGE, detail: null },
    },
  });
  await prisma.unit.updateMany({ where: { status: 'GENERATING' }, data: { status: 'FAILED' } });
  await prisma.document.updateMany({
    where: { status: 'EXTRACTING' },
    data: { status: 'FAILED', errorCode: 'EXTRACTION_FAILED', errorMessage: MESSAGE },
  });
}
