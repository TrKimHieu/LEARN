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
 * row lock. Bài gắn vào `unitId`; `places` là vị trí của từng bài trong kế hoạch chương, để bài tạo
 * lại sau về đúng chỗ của nó. Job cũng gắn vào chương, để lộ trình biết chương còn thiếu bài nào.
 */
export async function commitGeneration(
  jobId: string,
  rows: GenerationRows,
  unitId: string,
  error?: Prisma.InputJsonValue,
  places?: number[],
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
          unitId,
          ...(error ? { error } : {}),
        },
      });
      if (claimed.count === 0) return false;
      // Các chương sinh song song cùng khoá: tính orderIndex dưới khoá theo khoá học, trong transaction,
      // để không đụng @@unique([courseId, orderIndex]) sau khi đã trả tiền LLM.
      const courseId = rows.lessons[0]?.courseId;
      let start = 0;
      if (courseId) {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${courseId}))::text`;
        const { _max } = await tx.lesson.aggregate({
          where: { courseId, deletedAt: null },
          _max: { orderIndex: true },
        });
        start = (_max.orderIndex ?? -1) + 1;
      }
      await tx.lesson.createMany({
        data: rows.lessons.map((l, i) => ({
          ...l,
          orderIndex: start + i,
          unitId,
          orderInUnit: places?.[i] ?? i,
        })),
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
