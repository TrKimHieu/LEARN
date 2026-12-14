import type { Prisma } from '@learn/db';

/** Một trong hai người đã chặn người kia (chặn có hiệu lực cả hai chiều). */
export async function blockedBetween(
  db: Prisma.TransactionClient,
  a: string,
  b: string,
): Promise<boolean> {
  const row = await db.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { id: true },
  });
  return row !== null;
}

/** Gỡ mọi liên hệ giữa hai người: kết bạn (mọi trạng thái) và quyền vào khoá học của nhau. */
export async function severTies(tx: Prisma.TransactionClient, a: string, b: string) {
  await tx.friendship.deleteMany({
    where: {
      OR: [
        { requesterId: a, addresseeId: b },
        { requesterId: b, addresseeId: a },
      ],
    },
  });
  await tx.courseMember.deleteMany({
    where: {
      OR: [
        { userId: b, course: { ownerId: a } },
        { userId: a, course: { ownerId: b } },
      ],
    },
  });
}
