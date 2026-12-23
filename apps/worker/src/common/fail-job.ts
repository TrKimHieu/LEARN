import { prisma, refundJobCredits, type Prisma } from '@learn/db';

/** RUNNING → FAILED và hoàn credit trong một transaction. Trả `false` khi job đã ở trạng thái cuối. */
export function failJobAndRefund(
  aiJobId: string,
  error: { code: string; message: string; detail: unknown },
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const failed = await tx.aIJob.updateMany({
      where: { id: aiJobId, status: 'RUNNING' },
      data: { status: 'FAILED', finishedAt: new Date(), error: error as Prisma.InputJsonValue },
    });
    if (failed.count === 0) return false;
    await refundJobCredits(tx, aiJobId);
    return true;
  });
}
