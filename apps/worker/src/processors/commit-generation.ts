import { prisma } from '@learn/db';
import type { Prisma } from '@learn/db';
import { notifyAiJobFinished } from '../common/notify';

interface GenerationRows {
  lessons: Prisma.LessonCreateManyInput[];
  exercises: Prisma.ExerciseCreateManyInput[];
  questions: Prisma.QuestionCreateManyInput[];
  options: Prisma.AnswerOptionCreateManyInput[];
}

/** Job state and lesson batch commit together; cancellation and replay compete for one row lock. */
export async function commitGeneration(
  jobId: string,
  rows: GenerationRows,
  error?: Prisma.InputJsonValue,
): Promise<boolean> {
  const committed = await prisma.$transaction(
    async (tx) => {
      const claimed = await tx.aIJob.updateMany({
        where: { id: jobId, status: 'RUNNING' },
        data: {
          status: 'SUCCEEDED',
          progress: 100,
          progressLabel: 'Hoàn tất',
          finishedAt: new Date(),
          ...(error ? { error } : {}),
        },
      });
      if (claimed.count === 0) return false;
      const courseId = rows.lessons[0]?.courseId;
      // shortcut: G1 gom mọi bài vào chương 0; G2 thay bằng GENERATE_UNIT theo chương.
      // createMany+skipDuplicates là INSERT … ON CONFLICT DO NOTHING: hai job cùng khoá chạy song song không đụng unique.
      let unit: { id: string } | null = null;
      if (courseId) {
        const key = { courseId, orderIndex: 0 };
        await tx.unit.createMany({
          data: [{ ...key, title: 'Chương 1', status: 'READY' }],
          skipDuplicates: true,
        });
        unit = await tx.unit.findUniqueOrThrow({
          where: { courseId_orderIndex: key },
          select: { id: true },
        });
      }
      await tx.lesson.createMany({
        data: rows.lessons.map((l) => ({ ...l, unitId: unit?.id, orderInUnit: l.orderIndex })),
      });
      if (rows.exercises.length) await tx.exercise.createMany({ data: rows.exercises });
      if (rows.questions.length) await tx.question.createMany({ data: rows.questions });
      if (rows.options.length) await tx.answerOption.createMany({ data: rows.options });
      return true;
    },
    { timeout: 30000, maxWait: 10000 },
  );
  // Báo sau khi commit: job bị huỷ giữa chừng thì không có thông báo.
  if (committed) await notifyAiJobFinished(jobId, 'SUCCEEDED');
  return committed;
}
