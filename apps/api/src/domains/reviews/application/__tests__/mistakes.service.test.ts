import { describe, expect, it, vi } from 'vitest';
import { MistakesService, practiceFingerprint } from '../mistakes.service';

const Q = '11111111-1111-4111-8111-111111111111';
const now = new Date('2026-12-01T00:00:00Z');

function mistakeRow(over: Record<string, unknown> = {}) {
  return {
    questionId: Q,
    wrongCount: 1,
    correctStreak: 0,
    lastWrongAt: now,
    resolvedAt: null,
    lastAnswerKey: null,
    lastRequestHash: null,
    lastResponse: null,
    updatedAt: now,
    question: {
      id: Q,
      orderIndex: 0,
      type: 'TRUE_FALSE',
      prompt: 'Trời xanh?',
      points: 1,
      explanation: 'vì vậy',
      correctAnswer: { value: true },
      sourceChunkId: null,
      payload: null,
      options: [],
      exercise: {
        id: 'e1',
        lesson: { id: 'l1', title: 'Bài', course: { id: 'c1', title: 'Khoá' } },
      },
    },
    ...over,
  };
}

function setup(row: unknown, updated = 1) {
  const prisma = {
    mistakeItem: {
      findFirst: vi.fn(async (_a?: unknown) => row),
      findMany: vi.fn(async (_a?: unknown) => (row ? [row] : [])),
      updateMany: vi.fn(async (_a?: unknown) => ({ count: updated })),
    },
    documentChunk: { findUnique: vi.fn(async () => null) },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
  };
  const changeHearts = vi.fn(async (..._a: unknown[]) => undefined);
  const svc = new MistakesService({ client: prisma } as never, { changeHearts } as never);
  return { svc, prisma, changeHearts };
}

const answer = (value: boolean) => ({
  answer: { type: 'TRUE_FALSE' as const, questionId: Q, value },
});

describe('MistakesService.list', () => {
  it('chỉ câu chưa khép, của khoá đọc được, sai nhiều rồi gần đây trước', async () => {
    const { svc, prisma } = setup(mistakeRow());
    const res = await svc.list('u', 'c1');
    expect(res.items[0]).toMatchObject({
      exerciseId: 'e1',
      lessonId: 'l1',
      courseId: 'c1',
      wrongCount: 1,
    });
    expect(res.items[0]!.question).not.toHaveProperty('correctAnswer');
    const args = prisma.mistakeItem.findMany.mock.calls[0]![0] as {
      where: { userId: string; resolvedAt: null; question: unknown };
      orderBy: unknown;
    };
    expect(args.where.userId).toBe('u');
    expect(args.where.resolvedAt).toBeNull();
    expect(JSON.stringify(args.where.question)).toContain('"courseId":"c1"');
    expect(JSON.stringify(args.where.question)).toContain('"ownerId":"u"');
    expect(args.orderBy).toEqual([{ wrongCount: 'desc' }, { lastWrongAt: 'desc' }]);
  });
});

describe('MistakesService.practice', () => {
  it('đúng: cộng chuỗi, lưu key cùng phản hồi', async () => {
    const { svc, prisma } = setup(mistakeRow());
    const res = await svc.practice('u', Q, answer(true), 'k1');
    expect(res).toMatchObject({ isCorrect: true, correctStreak: 1, resolved: false });
    expect(prisma.mistakeItem.updateMany.mock.calls[0]![0]).toMatchObject({
      where: { updatedAt: now },
      data: { correctStreak: 1, lastAnswerKey: 'k1' },
    });
  });
  it('đúng lần 2 thì khép', async () => {
    const { svc } = setup(mistakeRow({ correctStreak: 1 }));
    expect(await svc.practice('u', Q, answer(true), null)).toMatchObject({
      resolved: true,
      correctStreak: 2,
    });
  });
  it('gửi lại cùng key: phát lại phản hồi cũ, không ghi lần hai', async () => {
    const prior = { questionId: Q, isCorrect: true, resolved: false, correctStreak: 1 };
    const { svc, prisma } = setup(
      mistakeRow({
        lastAnswerKey: 'k1',
        lastRequestHash: practiceFingerprint(Q, answer(true)),
        lastResponse: prior,
      }),
    );
    expect(await svc.practice('u', Q, answer(true), 'k1')).toEqual(prior);
    expect(prisma.mistakeItem.updateMany).not.toHaveBeenCalled();
  });
  it('không có lỗi sai (hoặc không có quyền đọc khoá): 404', async () => {
    const { svc } = setup(null);
    await expect(svc.practice('u', Q, answer(true), null)).rejects.toMatchObject({ status: 404 });
  });
  it('questionId trong body khác đường dẫn: 400', async () => {
    const { svc } = setup(mistakeRow());
    const bad = {
      answer: {
        type: 'TRUE_FALSE' as const,
        questionId: '22222222-2222-4222-8222-222222222222',
        value: true,
      },
    };
    await expect(svc.practice('u', Q, bad, null)).rejects.toMatchObject({ status: 400 });
  });
  it('cùng key nhưng khác câu trả lời: 409', async () => {
    const { svc } = setup(
      mistakeRow({
        lastAnswerKey: 'k1',
        lastRequestHash: practiceFingerprint(Q, answer(true)),
        lastResponse: {},
      }),
    );
    await expect(svc.practice('u', Q, answer(false), 'k1')).rejects.toMatchObject({ status: 409 });
  });
  it('dòng đã bị lượt khác ghi trong lúc chấm: 409, không ghi đè', async () => {
    const { svc } = setup(mistakeRow(), 0);
    await expect(svc.practice('u', Q, answer(true), null)).rejects.toMatchObject({ status: 409 });
  });
});
