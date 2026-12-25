import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { courseAnswerKeysSchema } from '@learn/contracts';
import { newId, prisma } from '@learn/db';
import { deleteFixtureCourses, registerVerified, requireSandbox } from './safety';

const API_URL = requireSandbox();

/** Thuật ngữ, thống kê, mục đã lưu, tim, nhiệm vụ và rương trên database thật. */
describe('Học tập và trò chơi', () => {
  const email = `study-it-${Date.now()}@learn.ai`;
  let token: string;
  let userId: string;
  let courseId: string;
  let unitId: string;
  let lessonId: string;
  let questionId: string;
  let exerciseId: string;

  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  const submit = (value: boolean) =>
    call('POST', `/lessons/${lessonId}/exercise/submit`, {
      exerciseId,
      durationMs: 90_000,
      answers: [{ type: 'TRUE_FALSE', questionId, value }],
    });

  beforeAll(async () => {
    const reg = await registerVerified(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Study@12345', displayName: 'Study Test' }),
    });
    token = ((await reg.json()) as { accessToken: string }).accessToken;
    userId = (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
    [courseId, unitId, lessonId, exerciseId, questionId] = Array.from({ length: 5 }, () =>
      newId(),
    ) as [string, string, string, string, string];
    await prisma.course.create({
      data: { id: courseId, ownerId: userId, title: 'Sinh học', language: 'vi' },
    });
    await prisma.unit.create({
      data: { id: unitId, courseId, orderIndex: 0, title: 'Tế bào', status: 'READY' },
    });
    await prisma.concept.create({
      data: {
        courseId,
        unitId,
        term: 'Lục lạp',
        termKey: 'lục lạp',
        definition: 'Bào quan quang hợp.',
        aliases: [],
      },
    });
    await prisma.lesson.create({
      data: {
        id: lessonId,
        courseId,
        unitId,
        orderIndex: 0,
        title: 'Bào quan',
        contentMd: '## Bào quan',
        status: 'PUBLISHED',
        exercises: {
          create: {
            id: exerciseId,
            orderIndex: 0,
            questions: {
              create: {
                id: questionId,
                orderIndex: 0,
                type: 'TRUE_FALSE',
                prompt: 'Lục lạp là nơi quang hợp.',
                correctAnswer: { value: true },
              },
            },
          },
        },
      },
    });
  });

  afterAll(async () => {
    await deleteFixtureCourses(userId, (ownerId) =>
      prisma.course.deleteMany({ where: { ownerId } }),
    );
    await prisma.user.deleteMany({ where: { email } });
  });

  it('đáp án cả khoá để chấm lúc mất mạng; người ngoài khoá nhận 404', async () => {
    const mine = await call('GET', `/courses/${courseId}/answer-keys`);
    expect(mine.status).toBe(200);
    expect(courseAnswerKeysSchema.parse(mine.body).keys).toEqual([
      expect.objectContaining({ questionId, correctAnswer: { value: true } }),
    ]);

    const strangerId = newId();
    const theirs = newId();
    await prisma.user.create({
      data: {
        id: strangerId,
        email: `study-stranger-${Date.now()}@learn.ai`,
        passwordHash: 'x',
        displayName: 'Khác',
      },
    });
    await prisma.course.create({
      data: { id: theirs, ownerId: strangerId, title: 'Của người khác', language: 'vi' },
    });
    try {
      expect((await call('GET', `/courses/${theirs}/answer-keys`)).status).toBe(404);
    } finally {
      await prisma.course.delete({ where: { id: theirs } });
      await prisma.user.delete({ where: { id: strangerId } });
    }
  });

  it('tạo bộ thẻ thuật ngữ hai lần song song: một bộ, không trùng thẻ', async () => {
    const [a, b] = await Promise.all([
      call('POST', `/courses/${courseId}/concepts/deck`),
      call('POST', `/courses/${courseId}/concepts/deck`),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.deckId).toBe(b.body.deckId);
    expect(await prisma.flashcard.count({ where: { userId } })).toBe(1);
  });

  it('câu sai mất 1 tim, vào thuật ngữ hay sai và tỉ lệ theo chương', async () => {
    expect((await submit(false)).body).toMatchObject({ passed: false, xpEarned: 10 });
    expect((await call('GET', '/game')).body).toMatchObject({ hearts: 4, maxHearts: 5 });
    const stats = (await call('GET', '/progress/stats')).body;
    expect(stats).toMatchObject({
      units: [{ unitId, correct: 0, total: 1, courseTitle: 'Sinh học' }],
      weakConcepts: [{ term: 'Lục lạp', wrongCount: 1 }],
    });
    expect((stats.days as { minutes: number }[]).at(-1)!.minutes).toBe(2);
    const calendar = (await call('GET', '/progress/calendar')).body;
    expect(calendar).toEqual({ today: calendar.today, studied: [calendar.today], frozen: [] });
  });

  it('ảnh đại diện: lưu, đọc lại, bỏ ảnh; ảnh lạ bị từ chối', async () => {
    const avatarImage = 'data:image/jpeg;base64,/9j/4AAQ';
    expect((await call('PATCH', '/auth/me', { avatarImage })).status).toBe(200);
    expect((await call('GET', '/auth/me')).body).toMatchObject({ user: { avatarImage } });
    const outside = await call('PATCH', '/auth/me', { avatarImage: 'https://x.test/a.png' });
    expect(outside.status).toBe(400);
    await call('PATCH', '/auth/me', { avatarImage: null });
    expect((await call('GET', '/auth/me')).body).toMatchObject({ user: { avatarImage: null } });
  });

  it('đọc bài tính vào phút học; gửi lại cùng lượt không cộng đôi; giờ tương lai tính là bây giờ', async () => {
    const before = (await call('GET', '/progress/overview')).body.minutesToday as number;
    const reading = { id: newId(), durationMs: 600_000, readAt: '2099-01-01T00:00:00.000Z' };
    for (let i = 0; i < 2; i++)
      expect((await call('POST', '/progress/readings', reading)).status).toBe(200);
    expect((await call('GET', '/progress/overview')).body.minutesToday).toBe(before + 10);
    expect((await call('POST', '/progress/readings', { ...reading, durationMs: 0 })).status).toBe(
      400,
    );
    // Lượt đọc 8 ngày trước thuộc tuần trước, không nằm trong 7 ngày gần nhất.
    const readAt = new Date(Date.now() - 8 * 86_400_000).toISOString();
    await call('POST', '/progress/readings', { id: newId(), durationMs: 180_000, readAt });
    const stats = (await call('GET', '/progress/stats')).body;
    expect(stats).toMatchObject({ previousMinutes: 3, units: [{ practiceLessonId: lessonId }] });
    expect(stats.days).toHaveLength(7);
    await prisma.readingSession.deleteMany({ where: { userId } });
  });

  it('rương: khoá khi chưa xong bài, mở một lần dù bấm hai lần song song', async () => {
    expect((await call('POST', `/game/chests/${unitId}/open`)).status).toBe(409);
    expect((await submit(true)).body).toMatchObject({ lessonCompleted: true });
    const [a, b] = await Promise.all([
      call('POST', `/game/chests/${unitId}/open`),
      call('POST', `/game/chests/${unitId}/open`),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body).toEqual(b.body);
    expect(await prisma.xpEvent.count({ where: { userId, source: 'CHEST' } })).toBe(1);
    const path = (await call('GET', `/courses/${courseId}/path`)).body;
    expect(path).toMatchObject({ units: [{ chest: 'OPENED' }] });
  });

  it('nhận thưởng nhiệm vụ: chưa xong thì chặn, xong thì cộng đúng một lần', async () => {
    const { quests } = (await call('GET', '/game')).body as unknown as {
      quests: { code: string; progress: number; target: number }[];
    };
    const undone = quests.find((q) => q.progress < q.target)!;
    expect((await call('POST', `/game/quests/${undone.code}/claim`)).status).toBe(409);
    await call('PATCH', '/auth/me/prefs', { dailyGoalMinutes: 5 });
    // 90 giây × 2 lượt đã nộp + 3 phút nữa là đủ mục tiêu 5 phút.
    await prisma.submission.updateMany({ where: { userId }, data: { durationMs: 180_000 } });
    const claims = await Promise.all([
      call('POST', '/game/quests/GOAL/claim'),
      call('POST', '/game/quests/GOAL/claim'),
    ]);
    expect(claims.map((c) => c.status)).toEqual([200, 200]);
    expect(await prisma.xpEvent.count({ where: { userId, source: 'QUEST' } })).toBe(1);
  });

  it('lưu lại chỉ cập nhật ghi chú; câu không thuộc bài thì 404', async () => {
    const first = await call('POST', '/bookmarks', { lessonId, questionId, note: 'xem lại' });
    const again = await call('POST', '/bookmarks', { lessonId, questionId, note: '' });
    expect(again.body).toMatchObject({ id: first.body.id, note: null });
    expect((await call('POST', '/bookmarks', { lessonId, questionId: newId() })).status).toBe(404);
    await call('DELETE', `/bookmarks/${first.body.id as string}`);
    expect((await call('GET', '/bookmarks')).body).toEqual({ bookmarks: [] });
  });

  it('từ chối link nội bộ', async () => {
    const res = await call('POST', '/documents/article', { url: 'https://127.0.0.1/x' });
    expect(res.status).toBe(400);
  });
});
