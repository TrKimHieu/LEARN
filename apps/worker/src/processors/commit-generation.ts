import { prisma } from '@learn/db';
import type { Prisma } from '@learn/db';
import { notifyAiJobFinished } from '../common/notify';

interface GenerationRows {
  lessons: Prisma.LessonCreateManyInput[];
  exercises: Prisma.ExerciseCreateManyInput[];
  questions: Prisma.QuestionCreateManyInput[];
  options: Prisma.AnswerOptionCreateManyInput[];
}

/**
 * Job state, lesson batch and unit status commit together; cancellation and replay compete for one
 * row lock. Bài gắn vào `unitId`, `orderInUnit` theo thứ tự batch (thứ tự kế hoạch của chương).
 */
export async function commitGeneration(
  jobId: string,
  rows: GenerationRows,
  unitId: string,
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
      await tx.lesson.createMany({
        data: rows.lessons.map((l, i) => ({ ...l, unitId, orderInUnit: i })),
      });
      if (rows.exercises.length) await tx.exercise.createMany({ data: rows.exercises });
      if (rows.questions.length) await tx.question.createMany({ data: rows.questions });
      if (rows.options.length) await tx.answerOption.createMany({ data: rows.options });
      await tx.unit.update({ where: { id: unitId }, data: { status: 'READY' } });
      return true;
    },
    { timeout: 30000, maxWait: 10000 },
  );
  // Báo sau khi commit: job bị huỷ giữa chừng thì không có thông báo.
  if (committed) await notifyAiJobFinished(jobId, 'SUCCEEDED');
  return committed;
}
