import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '@learn/db';
import Redis from 'ioredis';
import { requireSandbox, deleteFixtureCourses, registerVerified } from './safety';

/**
 * Chia sẻ khoá học (docs/archive/root/superpowers/specs/2026-12-09-course-sharing-design.md).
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
  const res = await registerVerified(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'ShareTest@12345', displayName: name }),
  });
  expect(res.status).toBe(200);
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
  // Trả lại suất đăng ký cho các file tích hợp chạy cùng (giới hạn 10 lần/phút/IP, xem đầu file).
  const redis = new Redis(process.env.REDIS_URL!);
  const keys = await redis.keys('rl:*');
  if (keys.length) await redis.del(...keys);
  await redis.quit();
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

  it('tên viết tắt và ảnh: chủ đổi được, thành viên chỉ xem, ảnh lạ bị từ chối', async () => {
    const coverImage = 'data:image/png;base64,iVBORw0KGgo=';
    const patch = (s: Session, body: unknown) => call(s, 'PATCH', `/courses/${courseId}`, body);
    const ok = await patch(owner, { code: ' IE104 ', coverImage });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ code: 'IE104', coverImage });
    expect((await patch(viewer, { code: 'X' })).status).toBe(404);
    expect((await patch(owner, { coverImage: 'https://example.com/a.png' })).status).toBe(400);

    const seen = (await (await call(viewer, 'GET', '/workspace')).json()) as {
      courses: { id: string; code: string | null; coverImage: string | null }[];
    };
    expect(seen.courses.find((c) => c.id === courseId)).toMatchObject({
      code: 'IE104',
      coverImage,
    });

    // Đổi thứ khác không làm mất; để trống là quay về mặc định.
    expect(await (await patch(owner, { description: 'x' })).json()).toMatchObject({
      code: 'IE104',
    });
    expect(await (await patch(owner, { code: '', coverImage: null })).json()).toMatchObject({
      code: null,
      coverImage: null,
    });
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

describe('chia sẻ khoá học', () => {
  let shared: string;
  let friend: Session;
  let linkUser: Session;

  const tokenOf = (url: string) => url.split('/share/')[1]!;
  const notes = (s: Session, type: string) =>
    prisma.notification.count({ where: { userId: s.userId, type: type as never } });

  beforeAll(async () => {
    friend = viewer;
    linkUser = stranger;
    shared = (await seedCourse(owner.userId, 'Khoá để chia sẻ')).course.id;
    await prisma.friendship.create({
      data: {
        requesterId: owner.userId,
        addresseeId: friend.userId,
        status: 'ACCEPTED',
        acceptedAt: new Date(),
      },
    });
  });

  it('chia sẻ cho bạn bè: chỉ người là bạn được thêm, có thông báo', async () => {
    const res = await call(owner, 'POST', `/courses/${shared}/members`, {
      userIds: [friend.userId, linkUser.userId],
    });
    expect(res.status).toBe(200);
    const members = (await (await call(owner, 'GET', `/courses/${shared}/members`)).json()) as {
      members: Array<{ userId: string; source: string; displayName: string }>;
    };
    expect(members.members).toEqual([
      expect.objectContaining({
        userId: friend.userId,
        source: 'FRIEND',
        displayName: 'Người Học',
      }),
    ]);
    expect(await notes(friend, 'COURSE_SHARED')).toBeGreaterThanOrEqual(1);
    expect((await call(friend, 'GET', `/courses/${shared}`)).status).toBe(200);
    expect((await call(friend, 'GET', `/courses/${shared}/members`)).status).toBe(404);
  });

  it('link: tham gia song song không tạo trùng; chủ mở link không thành thành viên', async () => {
    const created = (await (await call(owner, 'POST', `/courses/${shared}/share-link`)).json()) as {
      link: { url: string };
    };
    const token = tokenOf(created.link.url);
    const preview = (await (await call(linkUser, 'GET', `/share/${token}`)).json()) as {
      title: string;
      ownerName: string;
      lessonCount: number;
    };
    expect(preview).toMatchObject({
      title: 'Khoá để chia sẻ',
      ownerName: 'Chủ Khoá',
      lessonCount: 2,
    });

    const [a, b] = await Promise.all([
      call(linkUser, 'POST', `/share/${token}/join`),
      call(linkUser, 'POST', `/share/${token}/join`),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await a.json()).toEqual({ courseId: shared, access: 'VIEWER' });
    expect(
      await prisma.courseMember.count({ where: { courseId: shared, userId: linkUser.userId } }),
    ).toBe(1);

    expect(await (await call(owner, 'POST', `/share/${token}/join`)).json()).toEqual({
      courseId: shared,
      access: 'OWNER',
    });
    expect(
      await prisma.courseMember.count({ where: { courseId: shared, userId: owner.userId } }),
    ).toBe(0);
  });

  it('tạo link mới / tắt link: link cũ chết, người đã vào giữ quyền', async () => {
    const old = tokenOf(
      (
        (await (await call(owner, 'GET', `/courses/${shared}/share-link`)).json()) as {
          link: { url: string };
        }
      ).link.url,
    );
    const fresh = tokenOf(
      (
        (await (await call(owner, 'POST', `/courses/${shared}/share-link`)).json()) as {
          link: { url: string };
        }
      ).link.url,
    );
    expect(fresh).not.toBe(old);
    expect((await call(friend, 'GET', `/share/${old}`)).status).toBe(404);
    expect((await call(owner, 'DELETE', `/courses/${shared}/share-link`)).status).toBe(200);
    expect((await call(friend, 'POST', `/share/${fresh}/join`)).status).toBe(404);
    expect(await (await call(owner, 'GET', `/courses/${shared}/share-link`)).json()).toEqual({
      link: null,
    });
    expect((await call(linkUser, 'GET', `/courses/${shared}`)).status).toBe(200);
    expect((await call(linkUser, 'POST', `/share/not-a-real-token-123456/join`)).status).toBe(404);
  });

  it('đóng băng: chủ mất khỏi danh sách, thành viên vẫn học; mở lại bằng link cũ', async () => {
    const token = tokenOf(
      (
        (await (await call(owner, 'POST', `/courses/${shared}/share-link`)).json()) as {
          link: { url: string };
        }
      ).link.url,
    );
    expect((await call(owner, 'POST', `/courses/${shared}/hide`)).status).toBe(200);
    const ws = (await (await call(owner, 'GET', '/workspace')).json()) as {
      courses: Array<{ id: string }>;
    };
    expect(ws.courses.some((c) => c.id === shared)).toBe(false);
    const detail = (await (await call(owner, 'GET', `/courses/${shared}`)).json()) as {
      ownerHidden: boolean;
    };
    expect(detail.ownerHidden).toBe(true);
    expect((await call(owner, 'PATCH', `/courses/${shared}`, { title: 'X' })).status).toBe(404);
    expect((await call(friend, 'GET', `/courses/${shared}/lessons`)).status).toBe(200);
    expect((await call(friend, 'GET', `/share/${token}`)).status).toBe(404);

    expect(await (await call(owner, 'POST', `/share/${token}/join`)).json()).toMatchObject({
      access: 'OWNER',
    });
    const back = (await (await call(owner, 'GET', `/courses/${shared}`)).json()) as {
      ownerHidden: boolean;
    };
    expect(back.ownerHidden).toBe(false);
    expect((await call(friend, 'GET', `/share/${token}`)).status).toBe(404);
  });

  it('gỡ thành viên: mất quyền và có thông báo; tự gỡ thì giữ tiến độ', async () => {
    expect(
      (await call(owner, 'DELETE', `/courses/${shared}/members/${linkUser.userId}`)).status,
    ).toBe(200);
    expect((await call(linkUser, 'GET', `/courses/${shared}`)).status).toBe(404);
    expect(await notes(linkUser, 'COURSE_ACCESS_REMOVED')).toBe(1);

    await call(
      friend,
      'POST',
      `/courses/${shared}/lessons/${(await prisma.lesson.findFirstOrThrow({ where: { courseId: shared } })).id}/start`,
    );
    expect((await call(friend, 'DELETE', `/courses/${shared}/membership`)).status).toBe(200);
    expect((await call(friend, 'GET', `/courses/${shared}`)).status).toBe(404);
    expect(
      await prisma.learningProgress.count({ where: { userId: friend.userId, courseId: shared } }),
    ).toBe(1);
    expect((await call(owner, 'DELETE', `/courses/${shared}/membership`)).status).toBe(404);
  });

  it('xoá hẳn: mọi thành viên nhận COURSE_DELETED, quyền bị xoá, quyền bị xoá', async () => {
    await call(owner, 'POST', `/courses/${shared}/members`, { userIds: [friend.userId] });
    const before = await notes(friend, 'COURSE_DELETED');
    expect((await call(owner, 'DELETE', `/courses/${shared}`)).status).toBe(200);
    expect(await notes(friend, 'COURSE_DELETED')).toBe(before + 1);
    const n = await prisma.notification.findFirstOrThrow({
      where: { userId: friend.userId, type: 'COURSE_DELETED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(n.payload).toMatchObject({
      courseId: shared,
      courseTitle: 'Khoá để chia sẻ',
      actorName: 'Chủ Khoá',
    });
    expect(await prisma.courseMember.count({ where: { courseId: shared } })).toBe(0);
    // Đẩy job push: unit test NotificationsService. Ở đây worker sandbox nhận và xoá job ngay.
    expect((await call(friend, 'GET', `/courses/${shared}`)).status).toBe(404);
  });

  it('người học chặn chủ khoá: mất khoá, link cũ không vào lại được; bỏ chặn thì vào được', async () => {
    const id = (await seedCourse(owner.userId, 'Khoá sẽ bị chặn')).course.id;
    const { link } = (await (await call(owner, 'POST', `/courses/${id}/share-link`)).json()) as {
      link: { url: string };
    };
    const join = async () =>
      (await call(linkUser, 'POST', `/share/${tokenOf(link.url)}/join`)).status;
    expect(await join()).toBe(200);
    expect(await (await call(linkUser, 'GET', `/courses/${id}`)).json()).toMatchObject({
      ownerId: owner.userId,
    });
    expect(await (await call(owner, 'GET', `/courses/${id}`)).json()).toMatchObject({
      ownerId: null,
    });

    expect((await call(linkUser, 'POST', `/blocks/${owner.userId}`)).ok).toBe(true);
    expect((await call(linkUser, 'GET', `/courses/${id}`)).status).toBe(404);
    expect(await join()).toBe(404);
    expect((await call(linkUser, 'DELETE', `/blocks/${owner.userId}`)).ok).toBe(true);
    expect(await join()).toBe(200);
  });
});
