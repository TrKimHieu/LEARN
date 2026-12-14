import { afterEach, describe, expect, it } from 'vitest';
import { prisma, newId } from '@learn/db';
import { commitGeneration } from '../commit-generation';

if (
  process.env.NODE_ENV !== 'test' ||
  process.env.DATABASE_URL !==
    'postgresql://learn_m1:learn_m1@127.0.0.1:15432/learn_m1?schema=public'
)
  throw Error('Fixed M1 sandbox required');
const users: string[] = [];
async function fixture(status: 'RUNNING' | 'CANCELLED') {
  const user = await prisma.user.create({
    data: {
      email: `commit-${newId()}@example.invalid`,
      passwordHash: 'test-only',
      displayName: 'Commit fixture',
    },
  });
  users.push(user.id);
  const course = await prisma.course.create({
    data: { ownerId: user.id, title: 'Generation commit fixture' },
  });
  const job = await prisma.aIJob.create({
    data: {
      courseId: course.id,
      requestedById: user.id,
      type: 'GENERATE_LESSONS',
      idempotencyKey: newId(),
      inputParams: {},
      status,
    },
  });
  const rows = {
    lessons: [
      {
        id: newId(),
        courseId: course.id,
        aiJobId: job.id,
        title: 'Lesson',
        summary: 'Summary',
        contentMd: 'Content',
        orderIndex: 0,
        estimatedMinutes: 3,
        sourceChunkIds: [],
      },
    ],
    exercises: [],
    questions: [],
    options: [],
  };
  return { job, rows };
}
afterEach(async () => {
  for (const id of users.splice(0)) {
    await prisma.course.deleteMany({ where: { ownerId: id } });
    await prisma.user.delete({ where: { id } });
  }
});
describe('atomic generation persistence on real PostgreSQL', () => {
  it('cannot persist a result after cancellation', async () => {
    const { job, rows } = await fixture('CANCELLED');
    expect(await commitGeneration(job.id, rows)).toBe(false);
    expect(await prisma.lesson.count({ where: { aiJobId: job.id } })).toBe(0);
    expect((await prisma.aIJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'CANCELLED',
    );
  });
  it('concurrent replay commits exactly one batch and one terminal state', async () => {
    const { job, rows } = await fixture('RUNNING');
    const outcomes = await Promise.all([
      commitGeneration(job.id, rows),
      commitGeneration(job.id, rows),
    ]);
    expect(outcomes.sort()).toEqual([false, true]);
    expect(await prisma.lesson.count({ where: { aiJobId: job.id } })).toBe(1);
    expect((await prisma.aIJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'SUCCEEDED',
    );
  });
  it('gắn mọi bài vào đúng một chương mặc định, kể cả job thứ hai cùng khoá', async () => {
    const { job, rows } = await fixture('RUNNING');
    expect(await commitGeneration(job.id, rows)).toBe(true);
    const courseId = rows.lessons[0]!.courseId;
    const job2 = await prisma.aIJob.create({
      data: {
        courseId,
        requestedById: job.requestedById,
        type: 'GENERATE_LESSONS',
        idempotencyKey: newId(),
        inputParams: {},
        status: 'RUNNING',
      },
    });
    const lesson2 = { ...rows.lessons[0]!, id: newId(), aiJobId: job2.id, orderIndex: 1 };
    expect(await commitGeneration(job2.id, { ...rows, lessons: [lesson2] })).toBe(true);
    const units = await prisma.unit.findMany({ where: { courseId } });
    expect(units).toHaveLength(1);
    expect(units[0]).toMatchObject({ orderIndex: 0, status: 'READY', title: 'Chương 1' });
    const lessons = await prisma.lesson.findMany({
      where: { courseId },
      orderBy: { orderIndex: 'asc' },
    });
    expect(lessons.map((l) => [l.unitId, l.orderInUnit])).toEqual([
      [units[0]!.id, 0],
      [units[0]!.id, 1],
    ]);
  });
  it('hai job cùng khoá commit song song vẫn chỉ tạo một chương', async () => {
    const { job, rows } = await fixture('RUNNING');
    const courseId = rows.lessons[0]!.courseId;
    const job2 = await prisma.aIJob.create({
      data: {
        courseId,
        requestedById: job.requestedById,
        type: 'GENERATE_LESSONS',
        idempotencyKey: newId(),
        inputParams: {},
        status: 'RUNNING',
      },
    });
    const lesson2 = { ...rows.lessons[0]!, id: newId(), aiJobId: job2.id, orderIndex: 1 };
    const outcomes = await Promise.all([
      commitGeneration(job.id, rows),
      commitGeneration(job2.id, { ...rows, lessons: [lesson2] }),
    ]);
    expect(outcomes).toEqual([true, true]);
    expect(await prisma.unit.count({ where: { courseId } })).toBe(1);
    expect(await prisma.lesson.count({ where: { courseId, unitId: null } })).toBe(0);
  });
});
