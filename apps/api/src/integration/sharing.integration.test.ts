import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '@learn/db';
import { requireSandbox, deleteFixtureCourses } from './safety';

/**
 * Chia sẻ khoá học (docs/superpowers/specs/2026-12-09-course-sharing-design.md).
 * Một file, ít tài khoản: `POST /auth/register` giới hạn 10 lần/phút/IP.
 * Cần sandbox như `quota.integration.test.ts`.
 */
const API_URL = requireSandbox();

interface Session {
  email: string;
  token: string;
  userId: string;
  name: string;
}

async function register(prefix: string, name: string): Promise<Session> {
  const email = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@learn.ai`;
  const res = await fetch(`${API_URL}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'ShareTest@12345', displayName: name }),
  });
  expect(res.status).toBe(201);
  const token = ((await res.json()) as { accessToken: string }).accessToken;
  const userId = (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
  return { email, token, userId, name };
}

const call = (s: Session, method: string, path: string, body?: unknown) =>
  fetch(`${API_URL}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

let owner: Session;
let viewer: Session;
let stranger: Session;
let courseId: string;
let lessonId: string;
let lesson2Id: string;
let exerciseId: string;
let optionId: string;
let questionId: string;

async function seedCourse(ownerId: string, title: string) {
  const course = await prisma.course.create({ data: { ownerId, title, status: 'READY' } });
  const l1 = await prisma.lesson.create({
    data: { courseId: course.id, orderIndex: 0, title: 'Bài 1', contentMd: 'Nội dung 1.' },
  });
  const l2 = await prisma.lesson.create({
    data: { courseId: course.id, orderIndex: 1, title: 'Bài 2', contentMd: 'Nội dung 2.' },
  });
  const exercise = await prisma.exercise.create({
    data: { lessonId: l1.id, orderIndex: 0, title: 'Luyện' },
  });
  const q = await prisma.question.create({
    data: {
      exerciseId: exercise.id,
      orderIndex: 0,
      type: 'MULTIPLE_CHOICE',
      prompt: 'Chọn đúng',
      correctAnswer: {},
      options: {
        create: [
          { orderIndex: 0, label: 'A', content: 'Đúng', isCorrect: true },
          { orderIndex: 1, label: 'B', content: 'Sai', isCorrect: false },
        ],
      },
    },
    include: { options: true },
  });
  return { course, l1, l2, exercise, q };
}

beforeAll(async () => {
  owner = await register('share-owner', 'Chủ Khoá');
  viewer = await register('share-viewer', 'Người Học');
  stranger = await register('share-stranger', 'Người Lạ');
  const seed = await seedCourse(owner.userId, 'Khoá chia sẻ');
  courseId = seed.course.id;
  lessonId = seed.l1.id;
  lesson2Id = seed.l2.id;
  exerciseId = seed.exercise.id;
  questionId = seed.q.id;
  optionId = seed.q.options.find((o) => o.isCorrect)!.id;
  await prisma.courseMember.create({
    data: { courseId, userId: viewer.userId, source: 'FRIEND', addedById: owner.userId },
  });
});

afterAll(async () => {
  for (const s of [owner, viewer, stranger]) {
    if (!s) continue;
    await prisma.notification.deleteMany({ where: { userId: s.userId } });
    await prisma.pushToken.deleteMany({ where: { userId: s.userId } });
    await prisma.lesson.deleteMany({ where: { course: { ownerId: s.userId } } });
    await deleteFixtureCourses(s.userId, (ownerId) =>
      prisma.course.deleteMany({ where: { ownerId } }),
    );
    await prisma.user.deleteMany({ where: { email: s.email } });
  }
});

describe('quyền đọc/sửa của thành viên', () => {
  const reads = () =>
    [
      ['GET', `/courses/${courseId}`],
      ['GET', `/courses/${courseId}/lessons`],
      ['GET', `/courses/${courseId}/lessons/${lessonId}`],
      ['GET', `/courses/${courseId}/lessons/${lessonId}/sources`],
      ['GET', `/lessons/${lessonId}/exercise`],
      ['GET', `/progress/course/${courseId}`],
    ] as const;
  const writes = () =>
    [
      ['PATCH', `/courses/${courseId}`, { title: 'Đổi tên' }],
      ['DELETE', `/courses/${courseId}`],
      ['PATCH', `/courses/${courseId}/lessons/${lessonId}`, { title: 'Sửa bài' }],
      ['PATCH', `/courses/${courseId}/lessons/reorder`, { lessonIds: [lesson2Id, lessonId] }],
      ['DELETE', `/courses/${courseId}/lessons/${lesson2Id}`],
      ['POST', `/courses/${courseId}/generate-lessons`, {}],
      [
        'POST',
        `/courses/${courseId}/documents/upload-url`,
        {
          filename: 'a.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 10,
          checksumSha256: 'a'.repeat(64),
        },
      ],
      ['GET', `/courses/${courseId}/documents`],
    ] as const;

  it('thành viên đọc được mọi thứ để học', async () => {
    for (const [method, path] of reads()) {
      const res = await call(viewer, method, path);
      expect(res.status, `${method} ${path}`).toBe(200);
    }
    const detail = (await (await call(viewer, 'GET', `/courses/${courseId}`)).json()) as {
      access: string;
      ownerName: string | null;
      ownerHidden: boolean;
    };
    expect(detail).toMatchObject({ access: 'VIEWER', ownerName: 'Chủ Khoá', ownerHidden: false });
  });

  it('thành viên học: bắt đầu bài và nộp bài tập', async () => {
    expect(
      (await call(viewer, 'POST', `/courses/${courseId}/lessons/${lessonId}/start`)).status,
    ).toBeLessThan(300);
    const check = await call(viewer, 'POST', `/lessons/${lessonId}/exercise/check`, {
      exerciseId,
      answer: { questionId, optionId },
    });
    expect(check.status).not.toBe(404);
  });

  it('thành viên và người lạ không sửa được gì (404)', async () => {
    for (const s of [viewer, stranger]) {
      for (const [method, path, body] of writes()) {
        const res = await call(s, method, path, body);
        expect(res.status, `${s.name} ${method} ${path}`).toBe(404);
      }
    }
  });

  it('người lạ không đọc được gì (404)', async () => {
    for (const [method, path] of reads()) {
      expect((await call(stranger, method, path)).status, `${method} ${path}`).toBe(404);
    }
  });

  it('workspace của thành viên có khoá với access VIEWER', async () => {
    const body = (await (await call(viewer, 'GET', '/workspace')).json()) as {
      courses: Array<{ id: string; access: string; ownerName: string | null }>;
    };
    expect(body.courses.find((c) => c.id === courseId)).toMatchObject({
      access: 'VIEWER',
      ownerName: 'Chủ Khoá',
    });
  });

  it('tiến độ tách riêng: thành viên học không đổi tiến độ của chủ', async () => {
    const before = await (await call(owner, 'GET', `/progress/course/${courseId}`)).json();
    await call(viewer, 'POST', `/courses/${courseId}/lessons/${lesson2Id}/start`);
    const after = await (await call(owner, 'GET', `/progress/course/${courseId}`)).json();
    expect(after).toEqual(before);
  });

  it('khoá được chia sẻ không tính vào giới hạn số khoá của người nhận', async () => {
    const res = await call(viewer, 'POST', '/courses', { title: 'Khoá riêng', language: 'vi' });
    expect(res.status).toBe(201);
  });
});

describe('thông báo và push token', () => {
  it('user khác không đọc hay đánh dấu được thông báo của mình', async () => {
    const n = await prisma.notification.create({
      data: {
        userId: viewer.userId,
        type: 'COURSE_SHARED',
        payload: { courseId, courseTitle: 'Khoá chia sẻ', actorName: 'Chủ Khoá' },
      },
    });
    const mine = (await (await call(viewer, 'GET', '/notifications')).json()) as {
      notifications: Array<{ id: string }>;
      unread: number;
    };
    expect(mine.notifications.some((x) => x.id === n.id)).toBe(true);
    const theirs = (await (await call(stranger, 'GET', '/notifications')).json()) as {
      notifications: Array<{ id: string }>;
    };
    expect(theirs.notifications.some((x) => x.id === n.id)).toBe(false);

    expect((await call(stranger, 'POST', '/notifications/read', { ids: [n.id] })).status).toBe(200);
    expect(
      (await prisma.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt,
    ).toBeNull();
    expect((await call(viewer, 'POST', '/notifications/read', { all: true })).status).toBe(200);
    expect(
      (await prisma.notification.findUniqueOrThrow({ where: { id: n.id } })).readAt,
    ).not.toBeNull();
  });

  it('cùng push token đăng ký từ user khác thì chuyển sang user mới', async () => {
    const token = `ExponentPushToken[share-${Date.now()}]`;
    expect(
      (await call(viewer, 'POST', '/push-tokens', { token, platform: 'android' })).status,
    ).toBe(200);
    expect(
      (await call(stranger, 'POST', '/push-tokens', { token, platform: 'android' })).status,
    ).toBe(200);
    const row = await prisma.pushToken.findUniqueOrThrow({ where: { token } });
    expect(row.userId).toBe(stranger.userId);
    expect((await call(viewer, 'DELETE', `/push-tokens/${encodeURIComponent(token)}`)).status).toBe(
      200,
    );
    expect(await prisma.pushToken.count({ where: { token } })).toBe(1);
    expect(
      (await call(stranger, 'DELETE', `/push-tokens/${encodeURIComponent(token)}`)).status,
    ).toBe(200);
    expect(await prisma.pushToken.count({ where: { token } })).toBe(0);
  });
});
