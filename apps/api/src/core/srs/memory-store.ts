import type { Prisma } from '@learn/db';
import { INITIAL_HALF_LIFE_DAYS, nextHalfLife, nextMistake } from './mastery';

type Tx = Prisma.TransactionClient;

/**
 * Ghi kho lỗi sai sau một phiên trả lời (lượt nộp bài, lượt chấm thẻ). Chạy trong transaction của
 * phiên đó: phiên rollback thì lỗi sai cũng không đổi.
 */
export async function recordAnswers(
  tx: Tx,
  userId: string,
  answers: Array<{ questionId: string; isCorrect: boolean }>,
  now: Date,
): Promise<void> {
  if (answers.length === 0) return;
  const existing = await tx.mistakeItem.findMany({
    where: { userId, questionId: { in: answers.map((a) => a.questionId) } },
  });
  const byQuestion = new Map(existing.map((m) => [m.questionId, m]));
  for (const a of answers) {
    const current = byQuestion.get(a.questionId) ?? null;
    const next = nextMistake(current, a.isCorrect, now);
    if (!next || next === current) continue;
    await tx.mistakeItem.upsert({
      where: { userId_questionId: { userId, questionId: a.questionId } },
      create: { userId, questionId: a.questionId, firstWrongAt: now, ...next },
      update: next,
    });
  }
}

/** Cập nhật độ thành thạo bài sau một lượt nộp bài tập (điểm 0..100). */
export async function recordMastery(
  tx: Tx,
  userId: string,
  lessonId: string,
  percent: number,
  now: Date,
): Promise<void> {
  const current = await tx.lessonMastery.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  });
  const halfLifeDays = nextHalfLife(current?.halfLifeDays ?? INITIAL_HALF_LIFE_DAYS, percent);
  await tx.lessonMastery.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, halfLifeDays, lastPracticedAt: now },
    update: { halfLifeDays, lastPracticedAt: now },
  });
}
