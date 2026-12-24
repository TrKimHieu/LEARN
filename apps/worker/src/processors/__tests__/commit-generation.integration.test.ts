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
  const unit = await prisma.unit.create({
    data: { courseId: course.id, orderIndex: 0, title: 'Chương 1', status: 'GENERATING' },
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
  return { job, rows, unit };
}
afterEach(async () => {
  for (const id of users.splice(0)) {
    await prisma.course.deleteMany({ where: { ownerId: id } });
    await prisma.user.delete({ where: { id } });
  }
});
describe('atomic generation persistence on real PostgreSQL', () => {
  it('cannot persist a result after cancellation', async () => {
    const { job, rows, unit } = await fixture('CANCELLED');
    expect(await commitGeneration(job.id, rows, unit.id)).toBe(false);
    expect(await prisma.lesson.count({ where: { aiJobId: job.id } })).toBe(0);
    expect((await prisma.aIJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'CANCELLED',
    );
  });
  it('concurrent replay commits exactly one batch and one terminal state', async () => {
    const { job, rows, unit } = await fixture('RUNNING');
    const outcomes = await Promise.all([
      commitGeneration(job.id, rows, unit.id),
      commitGeneration(job.id, rows, unit.id),
    ]);
    expect(outcomes.sort()).toEqual([false, true]);
    expect(await prisma.lesson.count({ where: { aiJobId: job.id } })).toBe(1);
    expect((await prisma.aIJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'SUCCEEDED',
    );
  });
  it('gắn bài vào chương, orderInUnit theo thứ tự batch, chương READY', async () => {
    const { job, rows, unit } = await fixture('RUNNING');
    const second = { ...rows.lessons[0]!, id: newId(), orderIndex: 7 };
    expect(
      await commitGeneration(job.id, { ...rows, lessons: [...rows.lessons, second] }, unit.id),
    ).toBe(true);
    const lessons = await prisma.lesson.findMany({
      where: { unitId: unit.id },
      orderBy: { orderInUnit: 'asc' },
    });
    expect(lessons.map((l) => [l.id, l.orderInUnit])).toEqual([
      [rows.lessons[0]!.id, 0],
      [second.id, 1],
    ]);
    expect((await prisma.unit.findUniqueOrThrow({ where: { id: unit.id } })).status).toBe('READY');
  });
  it('tạo nốt bài thiếu: bài mới về đúng chỗ, job gắn vào chương', async () => {
    const { job, rows, unit } = await fixture('RUNNING');
    await prisma.lesson.create({
      data: {
        courseId: unit.courseId,
        unitId: unit.id,
        title: 'Đã có',
        contentMd: 'x',
        orderIndex: 0,
        orderInUnit: 0,
      },
    });
    await prisma.unit.update({ where: { id: unit.id }, data: { status: 'READY' } });
    expect(await commitGeneration(job.id, rows, unit.id, undefined, [2])).toBe(true);
    const made = await prisma.lesson.findUniqueOrThrow({ where: { id: rows.lessons[0]!.id } });
    expect([made.orderInUnit, made.orderIndex]).toEqual([2, 1]);
    expect((await prisma.aIJob.findUniqueOrThrow({ where: { id: job.id } })).unitId).toBe(unit.id);
  });
  it('job đã huỷ thì chương không đổi trạng thái', async () => {
    const { job, rows, unit } = await fixture('CANCELLED');
    expect(await commitGeneration(job.id, rows, unit.id)).toBe(false);
    expect((await prisma.unit.findUniqueOrThrow({ where: { id: unit.id } })).status).toBe(
      'GENERATING',
    );
  });
  it('hai chương cùng khoá commit song song với orderIndex trùng vẫn qua cả hai', async () => {
    const { job, rows, unit } = await fixture('RUNNING');
    const courseId = unit.courseId;
    const unit2 = await prisma.unit.create({
      data: { courseId, orderIndex: 1, title: 'Chương 2', status: 'GENERATING' },
    });
    const job2 = await prisma.aIJob.create({
      data: {
        courseId,
        requestedById: job.requestedById,
        type: 'GENERATE_UNIT',
        idempotencyKey: newId(),
        inputParams: {},
        status: 'RUNNING',
      },
    });
    const lesson2 = { ...rows.lessons[0]!, id: newId(), aiJobId: job2.id };
    const outcomes = await Promise.all([
      commitGeneration(job.id, rows, unit.id),
      commitGeneration(job2.id, { ...rows, lessons: [lesson2] }, unit2.id),
    ]);
    expect(outcomes).toEqual([true, true]);
    const idx = (await prisma.lesson.findMany({ where: { courseId } })).map((l) => l.orderIndex);
    expect(idx.sort()).toEqual([0, 1]);
  });
});
