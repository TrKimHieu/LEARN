import { uuidv7 } from 'uuidv7';
import type { CreditTransactionType, Prisma } from '../generated/client';

export class InsufficientCreditsError extends Error {
  constructor(
    readonly required: number,
    readonly balance: number,
  ) {
    super('INSUFFICIENT_CREDITS');
  }
}

/**
 * Đường DUY NHẤT đổi số dư credit. Khoá dòng tài khoản rồi mới đọc, nên các lượt đồng thời xếp hàng.
 * `refKey` đã ghi sổ thì trả `false` và không đổi gì (webhook gửi lại, job báo lỗi hai lần).
 */
export async function moveCredits(
  tx: Prisma.TransactionClient,
  move: {
    userId: string;
    type: CreditTransactionType;
    amount: number;
    refKey: string;
    note?: string;
  },
): Promise<boolean> {
  const { userId, type, amount, refKey, note } = move;
  await tx.creditAccount.createMany({ data: [{ userId }], skipDuplicates: true });
  const [account] = await tx.$queryRaw<
    Array<{ balance: number }>
  >`SELECT "balance" FROM "CreditAccount" WHERE "userId" = ${userId} FOR UPDATE`;
  if (await tx.creditTransaction.findUnique({ where: { refKey }, select: { id: true } }))
    return false;

  const balance = account!.balance;
  const balanceAfter = balance + amount;
  if (balanceAfter < 0) throw new InsufficientCreditsError(-amount, balance);
  await tx.creditAccount.update({ where: { userId }, data: { balance: balanceAfter } });
  await tx.creditTransaction.create({
    data: { id: uuidv7(), userId, type, amount, balanceAfter, refKey, note },
  });
  return true;
}

/** Hoàn credit của một job. Job không bị trừ (job nền cũ, admin chạy lại) hoặc đã hoàn thì không làm gì. */
export async function refundJobCredits(
  tx: Prisma.TransactionClient,
  jobId: string,
): Promise<boolean> {
  const spent = await tx.creditTransaction.findUnique({ where: { refKey: `spend:${jobId}` } });
  if (!spent) return false;
  return moveCredits(tx, {
    userId: spent.userId,
    type: 'REFUND',
    amount: -spent.amount,
    refKey: `refund:${jobId}`,
    note: spent.note ?? undefined,
  });
}
