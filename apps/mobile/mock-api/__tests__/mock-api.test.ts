/**
 * @jest-environment node
 *
 * Chạy API mock thật trên cổng ngẫu nhiên và kiểm MỌI response bằng Zod schema của app
 * (`src/contracts`) — nếu contracts đổi mà mock lệch, test này đỏ.
 */
import {
  NEARBY_SERVICE_UUID,
  shareTokenFromDevice,
  shareTokenFromUrl,
  tokenToUuid,
} from '../../src/features/sharing/nearby-packet';
import { randomUUID } from 'node:crypto';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { z } from 'zod';
import {
  adminAiJobDetailSchema,
  adminAiJobListSchema,
  adminCourseSchema,
  adminCreditOrderSchema,
  adminMetricsSchema,
  adminReportListSchema,
  adminUserSchema,
  aiJobSummarySchema,
  auditLogEntrySchema,
  blockedUsersSchema,
  bookmarkListSchema,
  studyCalendarSchema,
  bookmarkSchema,
  conceptDeckResultSchema,
  conceptListSchema,
  gameStateSchema,
  studyStatsSchema,
  CONTRACTS_HASH,
  courseAnswerKeysSchema,
  courseDetailSchema,
  coursePathSchema,
  courseSummarySchema,
  userPrefsSchema,
  documentListSchema,
  errorSchema,
  exerciseReadSchema,
  friendsOverviewSchema,
  inviteFriendResultSchema,
  leaderboardSchema,
  historyPageSchema,
  lessonReadSchema,
  lessonSourceSchema,
  lessonSummarySchema,
  metaResponseSchema,
  nativeAuthResponseSchema,
  registerResponseSchema,
  progressCourseSchema,
  progressOverviewSchema,
  submissionSchema,
  submitExerciseSchema,
  creditOrderDetailSchema,
  creditsResponseSchema,
  creditTransactionPageSchema,
  uploadUrlResponseSchema,
  reviewQueueResponseSchema,
  deckSummarySchema,
  deckListResponseSchema,
  deckDetailResponseSchema,
  flashcardSchema,
  dueFlashcardsResponseSchema,
  flashcardReviewResultSchema,
  flashcardDraftListSchema,
  acceptFlashcardDraftsResultSchema,
  mistakesResponseSchema,
  practiceMistakeResultSchema,
  sharePreviewSchema,
} from '@/contracts';

const { createApp } = require('../app') as { createApp: (o: object) => { server: Server } };

let base = '';
let close: () => Promise<void>;

beforeAll(async () => {
  const { server } = createApp({ jobMs: 200 });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise((r) => server.close(() => r()));
});
afterAll(() => close());

/** Dùng `http` của Node: `fetch` trong jest-expo bị thay bằng bản của Expo. */
function raw(method: string, path: string, headers: Record<string, string>, payload?: string) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = http.request(base + path, { method, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
    });
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

async function call(method: string, path: string, opts: { body?: unknown; token?: string } = {}) {
  const res = await raw(
    method,
    path,
    {
      'x-learn-client': 'native',
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  );
  return { status: res.status, json: res.text ? JSON.parse(res.text) : undefined };
}

function ok<T extends z.ZodTypeAny>(
  schema: T,
  res: { status: number; json: unknown },
  status = 200,
) {
  expect(res.status).toBe(status);
  const parsed = schema.safeParse(res.json);
  if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues, null, 2));
  return parsed.data as z.infer<T>;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function login(email = 'demo@learn.ai', password = 'Demo@12345') {
  return ok(
    nativeAuthResponseSchema,
    await call('POST', '/api/v1/auth/login', { body: { email, password } }),
  );
}

describe('hệ thống và xác thực', () => {
  it('meta khớp contracts của app', async () => {
    const meta = ok(metaResponseSchema, await call('GET', '/api/v1/meta'));
    expect(meta.contractsHash).toBe(CONTRACTS_HASH);
  });

  it('đăng nhập đúng/sai, lỗi theo envelope chuẩn', async () => {
    await login();
    const res = await call('POST', '/api/v1/auth/login', {
      body: { email: 'demo@learn.ai', password: 'sai' },
    });
    expect(res.status).toBe(401);
    const err = errorSchema.parse(res.json);
    expect(err.code).toBe('UNAUTHENTICATED');
    expect(err.requestId).toBeTruthy();
  });

  it('refresh xoay vòng; dùng lại token cũ thì thu hồi cả họ token', async () => {
    const first = await login();
    const second = ok(
      nativeAuthResponseSchema,
      await call('POST', '/api/v1/auth/refresh', { body: { refreshToken: first.refreshToken } }),
    );
    expect(second.refreshToken).not.toBe(first.refreshToken);
    const reuse = await call('POST', '/api/v1/auth/refresh', {
      body: { refreshToken: first.refreshToken },
    });
    expect(reuse.status).toBe(401);
    const revoked = await call('POST', '/api/v1/auth/refresh', {
      body: { refreshToken: second.refreshToken },
    });
    expect(revoked.status).toBe(401);
  });

  it('request không token hoặc token sai → 401', async () => {
    expect((await call('GET', '/api/v1/workspace')).status).toBe(401);
    expect((await call('GET', '/api/v1/workspace', { token: 'token-sai' })).status).toBe(401);
  });

  it('đăng ký tài khoản mới có workspace trống; trùng email → 409', async () => {
    const body = { email: 'dkmoi@learn.ai', password: 'Matkhau123', displayName: 'Người Mới' };
    ok(registerResponseSchema, await call('POST', '/api/v1/auth/register', { body }), 201);
    // Chưa xác minh: đăng nhập bị chặn, nhập mã sai không được, mã đúng cấp phiên.
    const login = await call('POST', '/api/v1/auth/login', {
      body: { email: body.email, password: body.password },
    });
    expect(login.status).toBe(403);
    expect(login.json.code).toBe('EMAIL_NOT_VERIFIED');
    expect(
      (
        await call('POST', '/api/v1/auth/verify-email', {
          body: { email: body.email, code: '000000' },
        })
      ).status,
    ).toBeGreaterThanOrEqual(400);
    const session = ok(
      nativeAuthResponseSchema,
      await call('POST', '/api/v1/auth/verify-email', {
        body: { email: body.email, code: '123456' },
      }),
    );
    const ws = await call('GET', '/api/v1/workspace', { token: session.accessToken });
    expect(ws.json.courses).toEqual([]);
    expect((await call('POST', '/api/v1/auth/register', { body })).status).toBe(409);
  });
});

describe('luồng người học với dữ liệu seed', () => {
  it('khóa học, bài học, bài tập, nộp bài, tiến trình', async () => {
    const { accessToken: token } = await login();

    const ws = await call('GET', '/api/v1/workspace', { token });
    const courses = ok(z.object({ courses: z.array(courseSummarySchema) }), ws).courses;
    const git = courses.find((c) => c.title === 'Lập trình TypeScript')!;
    expect(git.lessonCount).toBe(4);
    ok(courseDetailSchema, await call('GET', `/api/v1/courses/${git.id}`, { token }));
    const path = ok(
      coursePathSchema,
      await call('GET', `/api/v1/courses/${git.id}/path`, { token }),
    );
    expect(path.units.map((u) => u.lessonCount)).toEqual([4]);
    const empty = courses.find((c) => c.lessonCount === 0)!;
    expect(
      ok(coursePathSchema, await call('GET', `/api/v1/courses/${empty.id}/path`, { token })).units,
    ).toEqual([]);
    const first = courses.find((c) => c.title.startsWith('IE104'))!;
    // Khoá mở đầu phải có bài, để màn Học không trống.
    expect(
      ok(userPrefsSchema, await call('GET', '/api/v1/auth/me/prefs', { token })).activeCourseId,
    ).toBe(first.id);
    const patched = await call('PATCH', '/api/v1/auth/me/prefs', {
      token,
      body: { dailyGoalMinutes: 15 },
    });
    expect(ok(userPrefsSchema, patched)).toEqual({
      dailyGoalMinutes: 15,
      reminderHour: 19,
      activeCourseId: first.id,
    });
    ok(
      z.object({ documents: z.array(documentListSchema) }),
      await call('GET', `/api/v1/courses/${git.id}/documents`, { token }),
    );

    const lessons = ok(
      z.object({ lessons: z.array(lessonSummarySchema) }),
      await call('GET', `/api/v1/courses/${git.id}/lessons`, { token }),
    ).lessons;
    const lesson = lessons[2]!;
    ok(
      lessonReadSchema,
      await call('GET', `/api/v1/courses/${git.id}/lessons/${lesson.id}`, { token }),
    );
    const sources = ok(
      z.object({ sources: z.array(lessonSourceSchema) }),
      await call('GET', `/api/v1/courses/${git.id}/lessons/${lesson.id}/sources`, { token }),
    );
    expect(sources.sources.length).toBeGreaterThan(0);
    expect(
      (await call('POST', `/api/v1/courses/${git.id}/lessons/${lesson.id}/start`, { token }))
        .status,
    ).toBe(204);

    const ex = ok(
      exerciseReadSchema,
      await call('GET', `/api/v1/lessons/${lesson.id}/exercise`, { token }),
    );
    // Đáp án không được rời server trước khi nộp.
    expect(JSON.stringify(ex)).not.toMatch(/"key"|correctAnswer/);
    const answers = ex.questions.map((q) => {
      if (q.type === 'MULTIPLE_CHOICE')
        return { type: q.type, questionId: q.id, optionId: q.options[0]!.id };
      if (q.type === 'TRUE_FALSE') return { type: q.type, questionId: q.id, value: false };
      return { type: q.type, questionId: q.id, text: 'sai' };
    });
    expect(submitExerciseSchema.safeParse({ answers, exerciseId: ex.id }).success).toBe(true);
    const wrong = ok(
      submissionSchema,
      await call('POST', `/api/v1/lessons/${lesson.id}/exercise/submit`, {
        token,
        body: { answers, exerciseId: ex.id },
      }),
      201,
    );
    expect(wrong.passed).toBe(false);
    expect(wrong.results.every((r) => r.correctAnswer !== null)).toBe(true);

    const right = ok(
      submissionSchema,
      await call('POST', `/api/v1/lessons/${lesson.id}/exercise/submit`, {
        token,
        body: {
          exerciseId: ex.id,
          answers: wrong.results.map((r, i) => {
            const q = ex.questions[i]!;
            const k = r.correctAnswer as {
              optionId?: string;
              value?: boolean;
              acceptable?: string[];
            };
            if (q.type === 'MULTIPLE_CHOICE')
              return { type: q.type, questionId: q.id, optionId: k.optionId };
            if (q.type === 'TRUE_FALSE') return { type: q.type, questionId: q.id, value: k.value };
            return { type: q.type, questionId: q.id, text: k.acceptable![0] };
          }),
        },
      }),
      201,
    );
    expect(right.passed).toBe(true);
    expect(right.lessonCompleted).toBe(true);
    expect(right.attemptNo).toBe(2);

    const overview = ok(
      progressOverviewSchema,
      await call('GET', '/api/v1/progress/overview', { token }),
    );
    // Khoá IE104 mẫu có sẵn 6 bài xong; cộng 2 bài của khoá này.
    expect(overview.completedLessons).toBe(8);
    expect(overview.activeStreak).toBeGreaterThanOrEqual(3);
    ok(
      z.object({ courses: z.array(progressCourseSchema) }),
      await call('GET', '/api/v1/progress/courses', { token }),
    );
    const page1 = ok(
      historyPageSchema,
      await call('GET', '/api/v1/progress/history?limit=2', { token }),
    );
    expect(page1.nextCursor).not.toBeNull();
    const page2 = ok(
      historyPageSchema,
      await call('GET', `/api/v1/progress/history?limit=2&cursor=${page1.nextCursor}`, { token }),
    );
    expect(page2.items.length).toBeGreaterThan(0);
  });

  it('sửa, sắp xếp lại, xoá bài học', async () => {
    const { accessToken: token } = await login();
    const ws = await call('GET', '/api/v1/workspace', { token });
    const git = ws.json.courses.find((c: { title: string }) => c.title === 'Lập trình TypeScript');
    const list = (await call('GET', `/api/v1/courses/${git.id}/lessons`, { token })).json
      .lessons as { id: string }[];
    const patched = ok(
      lessonReadSchema,
      await call('PATCH', `/api/v1/courses/${git.id}/lessons/${list[0]!.id}`, {
        token,
        body: { title: 'Tiêu đề đã sửa' },
      }),
    );
    expect(patched.editedByUserAt).not.toBeNull();
    const reversed = list.map((l) => l.id).reverse();
    const re = ok(
      z.object({ lessons: z.array(lessonSummarySchema) }),
      await call('PATCH', `/api/v1/courses/${git.id}/lessons/reorder`, {
        token,
        body: { lessonIds: reversed },
      }),
    );
    expect(re.lessons.map((l) => l.id)).toEqual(reversed);
    expect(
      (await call('DELETE', `/api/v1/courses/${git.id}/lessons/${list[3]!.id}`, { token })).status,
    ).toBe(204);
    expect(
      (await call('GET', `/api/v1/courses/${git.id}/lessons/${list[3]!.id}`, { token })).status,
    ).toBe(404);
  });
});

describe('tạo khóa học → tải tài liệu → tạo bài học bằng AI giả', () => {
  async function newUser(email: string) {
    const body = { email, password: 'Matkhau123', displayName: 'Người Thử' };
    ok(registerResponseSchema, await call('POST', '/api/v1/auth/register', { body }), 201);
    return ok(
      nativeAuthResponseSchema,
      await call('POST', '/api/v1/auth/verify-email', { body: { email, code: '123456' } }),
    );
  }

  async function uploadDoc(token: string, courseId: string, filename: string) {
    const up = ok(
      uploadUrlResponseSchema,
      await call('POST', `/api/v1/courses/${courseId}/documents/upload-url`, {
        token,
        body: {
          filename,
          mimeType: 'text/markdown',
          sizeBytes: 11,
          checksumSha256: 'a'.repeat(64),
        },
      }),
      201,
    );
    // URL ký theo Host của request → điện thoại trong LAN tới được.
    expect(up.uploadUrl.startsWith(base)).toBe(true);
    const put = await raw('PUT', up.uploadUrl.slice(base.length), {}, 'hello world');
    expect(put.status).toBe(200);
    const confirm = await call('POST', `/api/v1/documents/${up.documentId}/confirm`, {
      token,
      body: { sizeBytes: 11 },
    });
    expect(confirm.status).toBe(200);
  }

  it('chạy trọn luồng', async () => {
    const { accessToken: token } = await newUser('luong@learn.ai');
    const course = ok(
      courseDetailSchema,
      await call('POST', '/api/v1/courses', { token, body: { title: 'Python nhập môn' } }),
      201,
    );
    const noDoc = await call('POST', `/api/v1/ai/courses/${course.id}/generate-lessons`, {
      token,
      body: {},
    });
    expect(noDoc.status).toBe(409);

    const exe = await call('POST', `/api/v1/courses/${course.id}/documents/upload-url`, {
      token,
      body: {
        filename: 'x.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 10,
        checksumSha256: 'a'.repeat(64),
      },
    });
    expect(exe.json.code).toBe('UNSUPPORTED_FILE_TYPE');

    await uploadDoc(token, course.id, 'python.md');
    await wait(500);
    const docs = ok(
      z.object({ documents: z.array(documentListSchema) }),
      await call('GET', `/api/v1/courses/${course.id}/documents`, { token }),
    ).documents;
    expect(docs[0]!.status).toBe('EXTRACTED');

    const job = ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/courses/${course.id}/generate-lessons`, {
        token,
        body: { difficulty: 'EASY' },
      }),
      202,
    );
    expect(['QUEUED', 'RUNNING']).toContain(job.status);
    await wait(1500);
    const done = ok(aiJobSummarySchema, await call('GET', `/api/v1/ai/jobs/${job.id}`, { token }));
    expect(done.status).toBe('SUCCEEDED');
    const lessons = (await call('GET', `/api/v1/courses/${course.id}/lessons`, { token })).json
      .lessons;
    expect(lessons).toHaveLength(4);
  });

  it('tên khóa học chứa "lỗi" → AI Job thất bại', async () => {
    const { accessToken: token } = await newUser('loi@learn.ai');
    const bad = ok(
      courseDetailSchema,
      await call('POST', '/api/v1/courses', { token, body: { title: 'Khóa lỗi thử nghiệm' } }),
      201,
    );
    await uploadDoc(token, bad.id, 'a.md');
    await wait(500);
    const job = ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/courses/${bad.id}/generate-lessons`, { token, body: {} }),
      202,
    );
    await wait(1500);
    const failed = ok(
      aiJobSummarySchema,
      await call('GET', `/api/v1/ai/jobs/${job.id}`, { token }),
    );
    expect(failed.status).toBe('FAILED');
    expect(failed.error?.code).toBe('AI_GENERATION_FAILED');
  });

  it('huỷ job đang chạy', async () => {
    const { accessToken: token } = await newUser('huy@learn.ai');
    const course = ok(
      courseDetailSchema,
      await call('POST', '/api/v1/courses', { token, body: { title: 'Khóa huỷ' } }),
      201,
    );
    await uploadDoc(token, course.id, 'b.md');
    await wait(500);
    const job = ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/courses/${course.id}/generate-lessons`, { token, body: {} }),
      202,
    );
    const cancelled = ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/jobs/${job.id}/cancel`, { token }),
    );
    expect(cancelled.status).toBe('CANCELLED');
    const listed = ok(
      z.object({ jobs: z.array(aiJobSummarySchema) }),
      await call('GET', `/api/v1/ai/jobs?courseId=${course.id}`, { token }),
    );
    expect(listed.jobs.map((j) => j.id)).toEqual([job.id]);
    await wait(1500);
    const after = ok(aiJobSummarySchema, await call('GET', `/api/v1/ai/jobs/${job.id}`, { token }));
    expect(after.status).toBe('CANCELLED');
  });

  it('vượt giới hạn khóa học → 402 QUOTA_EXCEEDED kèm meta', async () => {
    const { accessToken: token } = await newUser('quota@learn.ai');
    let last = { status: 201, json: undefined as unknown };
    for (let i = 0; i < 51; i++) {
      last = await call('POST', '/api/v1/courses', { token, body: { title: `Khóa ${i}` } });
    }
    expect(last.status).toBe(402);
    const err = errorSchema.parse(last.json);
    expect(err.code).toBe('QUOTA_EXCEEDED');
    expect(err.meta).toMatchObject({ metric: 'COURSES_CREATED', limit: 50 });
  });
});

describe('credit và quản trị', () => {
  it('nạp thử, tiêu, và chặn khi hết credit', async () => {
    const { accessToken: token } = await login();
    const before = ok(creditsResponseSchema, await call('GET', '/api/v1/credits', { token }));
    const made = await call('POST', '/api/v1/credits/orders', {
      token,
      body: { packageCode: 'P20' },
    });
    const order = creditOrderDetailSchema.parse(made.json);
    for (let i = 0; i < 2; i++)
      ok(
        creditOrderDetailSchema,
        await call('POST', `/api/v1/credits/orders/${order.id}/demo-pay`, { token }),
      );
    const after = ok(creditsResponseSchema, await call('GET', '/api/v1/credits', { token }));
    expect(after.balance).toBe(before.balance + 20_000);
    const log = ok(
      creditTransactionPageSchema,
      await call('GET', '/api/v1/credits/transactions', { token }),
    );
    expect(log.items[0]).toMatchObject({ type: 'TOPUP', amount: 20_000 });
  });

  it('admin bấm "Đã nhận tiền": cộng credit đúng một lần cho chủ đơn; người học bị 403', async () => {
    const { accessToken: token } = await login();
    const before = ok(creditsResponseSchema, await call('GET', '/api/v1/credits', { token }));
    const made = await call('POST', '/api/v1/credits/orders', {
      token,
      body: { packageCode: 'P20' },
    });
    const path = `/api/v1/admin/credit-orders/${creditOrderDetailSchema.parse(made.json).id}/settle`;
    expect((await call('POST', path, { token })).status).toBe(403);
    const admin = await login('admin@learn.ai', 'Admin@12345');
    expect((await call('POST', path, { token: admin.accessToken })).json).toEqual({ ok: true });
    expect((await call('POST', path, { token: admin.accessToken })).status).toBe(409);
    const after = ok(creditsResponseSchema, await call('GET', '/api/v1/credits', { token }));
    expect(after.balance).toBe(before.balance + 20_000);
  });

  it('admin xem số liệu, AI Job, nhật ký, chạy lại; người học bị 403', async () => {
    const learner = await login();
    expect(
      (await call('GET', '/api/v1/admin/metrics', { token: learner.accessToken })).status,
    ).toBe(403);

    const { accessToken: token } = await login('admin@learn.ai', 'Admin@12345');
    ok(adminMetricsSchema, await call('GET', '/api/v1/admin/metrics', { token }));
    ok(
      z.object({ users: z.array(adminUserSchema) }),
      await call('GET', '/api/v1/admin/users', { token }),
    );
    ok(
      z.object({ courses: z.array(adminCourseSchema) }),
      await call('GET', '/api/v1/admin/courses', { token }),
    );
    ok(
      z.object({ orders: z.array(adminCreditOrderSchema) }),
      await call('GET', '/api/v1/admin/credit-orders', { token }),
    );
    ok(adminReportListSchema, await call('GET', '/api/v1/admin/reports', { token }));
    const jobList = z.object({ jobs: z.array(adminAiJobListSchema) });
    const jobs = ok(jobList, await call('GET', '/api/v1/admin/ai-jobs', { token })).jobs;
    expect(jobs.length).toBeGreaterThan(0);
    const failedOnly = ok(
      jobList,
      await call('GET', '/api/v1/admin/ai-jobs?status=FAILED', { token }),
    ).jobs;
    expect(failedOnly.every((j) => j.status === 'FAILED')).toBe(true);
    const target = failedOnly.find((j) => j.error?.code === 'AI_GENERATION_TIMEOUT')!;
    ok(adminAiJobDetailSchema, await call('GET', `/api/v1/admin/ai-jobs/${target.id}`, { token }));
    const log = ok(
      z.object({ entries: z.array(auditLogEntrySchema) }),
      await call('GET', `/api/v1/admin/ai-jobs/${target.id}/audit-log`, { token }),
    );
    expect(log.entries.length).toBeGreaterThan(0);
    const retried = ok(
      adminAiJobListSchema,
      await call('POST', `/api/v1/admin/ai-jobs/${target.id}/retry`, { token }),
    );
    expect(retried.status).toBe('QUEUED');
  });

  it('endpoint không tồn tại → 404 theo envelope chuẩn', async () => {
    const res = await call('GET', '/api/v1/khong-co');
    expect(res.status).toBe(404);
    expect(errorSchema.parse(res.json).code).toBe('NOT_FOUND');
  });
});

describe('XP và bạn học (spec 2026-11-20)', () => {
  it('tổng quan trả XP do máy chủ tính', async () => {
    const { accessToken: token } = await login();
    const res = await call('GET', '/api/v1/progress/overview', { token });
    expect(res.json).toEqual(
      expect.objectContaining({ xpToday: expect.any(Number), dailyXpCap: 100 }),
    );
    expect(res.json.xpToday).toBeLessThanOrEqual(100);
  });

  it('mời, chấp nhận, xếp hạng, ẩn mình', async () => {
    const { accessToken: token } = await login();
    const first = ok(friendsOverviewSchema, await call('GET', '/api/v1/friends', { token }));
    expect(first.myCode).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    // Email luôn cùng một câu; mã lạ thì 404; mã của mình thì 400.
    const viaEmail = ok(
      inviteFriendResultSchema,
      await call('POST', '/api/v1/friends/invite', { token, body: { email: 'ai@do.vn' } }),
      201,
    );
    expect(viaEmail.message).toMatch(/Nếu email này có tài khoản/);
    expect(
      (await call('POST', '/api/v1/friends/invite', { token, body: { code: 'ZZZZZZZZ' } })).status,
    ).toBe(404);
    expect(
      (await call('POST', '/api/v1/friends/invite', { token, body: { code: first.myCode } }))
        .status,
    ).toBe(400);
    ok(
      inviteFriendResultSchema,
      await call('POST', '/api/v1/friends/invite', { token, body: { code: 'KETBAN22' } }),
      201,
    );

    const req = first.incoming[0]!;
    expect(
      (await call('POST', `/api/v1/friends/requests/${req.id}/accept`, { token })).status,
    ).toBe(201);
    const after = ok(friendsOverviewSchema, await call('GET', '/api/v1/friends', { token }));
    expect(after.incoming).toHaveLength(0);
    expect(after.outgoing).toHaveLength(1);
    expect(after.friends.map((f) => f.displayName)).toContain(req.displayName);

    const board = ok(
      leaderboardSchema,
      await call('GET', '/api/v1/friends/leaderboard', { token }),
    );
    expect(board.entries.filter((e) => e.me)).toHaveLength(1);
    expect(board.entries.map((e) => e.rank)).toEqual(board.entries.map((_, i) => i + 1));
    // Bạn đã ẩn XP không có trên bảng.
    const hiddenFriend = after.friends.find((f) => f.xpThisWeek === null)!;
    expect(board.entries.some((e) => e.userId === hiddenFriend.userId)).toBe(false);

    expect(
      (
        await call('PATCH', '/api/v1/friends/settings', {
          token,
          body: { leaderboardHidden: true },
        })
      ).status,
    ).toBe(200);
    expect(
      ok(friendsOverviewSchema, await call('GET', '/api/v1/friends', { token })).leaderboardHidden,
    ).toBe(true);
  });
});

describe('ôn tập, bộ thẻ, thẻ nháp AI, feedback, đổi mật khẩu', () => {
  it('hàng đợi trộn câu hỏi và thẻ; CRUD bộ thẻ; chấm thẻ', async () => {
    const { accessToken: token } = await login();
    const queue = ok(
      reviewQueueResponseSchema,
      await call('GET', '/api/v1/reviews/queue', { token }),
    );
    expect(queue.items.some((i) => i.kind === 'flashcard')).toBe(true);
    expect(queue.items.some((i) => i.kind === 'question')).toBe(true);

    const deck = ok(
      deckSummarySchema,
      await call('POST', '/api/v1/decks', { token, body: { title: 'Bộ thử' } }),
      201,
    );
    const card = ok(
      flashcardSchema,
      await call('POST', `/api/v1/decks/${deck.id}/cards`, {
        token,
        body: { front: 'A', back: 'B' },
      }),
      201,
    );
    expect(
      ok(deckDetailResponseSchema, await call('GET', `/api/v1/decks/${deck.id}/cards`, { token }))
        .cards,
    ).toHaveLength(1);
    const due = ok(
      dueFlashcardsResponseSchema,
      await call('GET', `/api/v1/decks/${deck.id}/due`, { token }),
    );
    expect(due.dueCount).toBe(1);
    const graded = ok(
      flashcardReviewResultSchema,
      await call('POST', `/api/v1/cards/${card.id}/review`, {
        token,
        body: { grade: 'GOOD', reviewedAt: new Date().toISOString() },
      }),
    );
    expect(graded.intervalDays).toBe(3);
    expect(
      ok(dueFlashcardsResponseSchema, await call('GET', `/api/v1/decks/${deck.id}/due`, { token }))
        .dueCount,
    ).toBe(0);
    ok(
      flashcardSchema,
      await call('PATCH', `/api/v1/cards/${card.id}`, { token, body: { front: 'A2' } }),
    );
    expect((await call('DELETE', `/api/v1/decks/${deck.id}`, { token })).status).toBe(204);
    expect(
      ok(deckListResponseSchema, await call('GET', '/api/v1/decks', { token })).decks.some(
        (d) => d.id === deck.id,
      ),
    ).toBe(false);
  });

  it('tải khoá offline: đáp án đủ cho mọi câu; tạo bộ và thẻ bằng id của máy, gửi lại không tạo thêm', async () => {
    const { accessToken: token } = await login();
    const { courses } = (await call('GET', '/api/v1/workspace', { token })).json as {
      courses: { id: string; lessonCount: number }[];
    };
    const courseId = courses.find((c) => c.lessonCount > 0)!.id;
    const { keys } = ok(
      courseAnswerKeysSchema,
      await call('GET', `/api/v1/courses/${courseId}/answer-keys`, { token }),
    );
    const { lessons } = (await call('GET', `/api/v1/courses/${courseId}/lessons`, { token }))
      .json as { lessons: { id: string }[] };
    const first = ok(
      exerciseReadSchema,
      await call('GET', `/api/v1/lessons/${lessons[0]!.id}/exercise`, { token }),
    );
    expect(keys.map((k) => k.questionId)).toEqual(
      expect.arrayContaining(first.questions.map((q) => q.id)),
    );

    const id = randomUUID();
    const cardId = randomUUID();
    for (let i = 0; i < 2; i++) {
      expect(
        (await call('POST', '/api/v1/decks', { token, body: { id, title: 'Offline' } })).json,
      ).toMatchObject({ id });
      expect(
        (
          await call('POST', `/api/v1/decks/${id}/cards`, {
            token,
            body: { id: cardId, front: 'A', back: 'B' },
          })
        ).json,
      ).toMatchObject({ id: cardId });
    }
    expect(
      ok(deckDetailResponseSchema, await call('GET', `/api/v1/decks/${id}/cards`, { token })).cards,
    ).toHaveLength(1);
  });

  it('luyện lỗi sai: có câu mẫu, đúng 2 lần liên tiếp thì khép, làm sai thì mở lại', async () => {
    const { accessToken: token } = await login();
    const list = async () =>
      ok(mistakesResponseSchema, await call('GET', '/api/v1/reviews/mistakes', { token })).items;
    const items = await list();
    expect(items.length).toBeGreaterThan(0);
    const { question, lessonId, exerciseId } = items[0]!;
    expect(question).not.toHaveProperty('key');

    const practice = async (answer: object) =>
      ok(
        practiceMistakeResultSchema,
        await call('POST', `/api/v1/reviews/mistakes/${question.id}`, {
          token,
          body: { answer: { type: 'MULTIPLE_CHOICE', questionId: question.id, ...answer } },
        }),
      );
    const other = question.options.at(-1)!.id;
    const { correctAnswer } = await practice({ optionId: other });
    const right = correctAnswer as { optionId: string };
    const wrong = { optionId: question.options.find((o) => o.id !== right.optionId)!.id };

    expect(await practice(wrong)).toMatchObject({
      isCorrect: false,
      resolved: false,
      correctStreak: 0,
    });
    expect(await practice(right)).toMatchObject({
      isCorrect: true,
      resolved: false,
      correctStreak: 1,
    });
    expect(await practice(right)).toMatchObject({
      isCorrect: true,
      resolved: true,
      correctStreak: 2,
    });
    expect((await list()).some((i) => i.question.id === question.id)).toBe(false);

    await call('POST', `/api/v1/lessons/${lessonId}/exercise/submit`, {
      token,
      body: {
        exerciseId,
        answers: [{ type: 'MULTIPLE_CHOICE', questionId: question.id, ...wrong }],
      },
    });
    expect((await list()).some((i) => i.question.id === question.id)).toBe(true);
    const elsewhere = ok(
      mistakesResponseSchema,
      await call('GET', `/api/v1/reviews/mistakes?courseId=${randomUUID()}`, { token }),
    );
    expect(elsewhere.items).toEqual([]);
  });

  it('tạo thẻ nháp bằng AI giả rồi chấp nhận vào bộ mới', async () => {
    const { accessToken: token } = await login();
    const ws = await call('GET', '/api/v1/workspace', { token });
    const courseId = ws.json.courses.find((c: { title: string }) =>
      c.title.includes('TypeScript'),
    ).id;
    const lessons = await call('GET', `/api/v1/courses/${courseId}/lessons`, { token });
    const job = ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/courses/${courseId}/generate-flashcards`, {
        token,
        body: { lessonId: lessons.json.lessons[0].id, count: 3 },
      }),
      202,
    );
    await wait(1500);
    const drafts = ok(
      flashcardDraftListSchema,
      await call('GET', `/api/v1/flashcards/drafts?aiJobId=${job.id}`, { token }),
    ).drafts;
    expect(drafts).toHaveLength(3);
    const res = ok(
      acceptFlashcardDraftsResultSchema,
      await call('POST', '/api/v1/flashcards/drafts/accept', {
        token,
        body: { draftIds: drafts.map((d) => d.id), newDeckTitle: 'Từ AI' },
      }),
    );
    expect(res.accepted).toBe(3);
  });

  it('tạo thẻ thẳng từ tài liệu, không có khoá học', async () => {
    const { accessToken: token } = await login();
    const job = ok(
      aiJobSummarySchema,
      await call('POST', '/api/v1/ai/generate-flashcards', {
        token,
        body: { sources: [{ name: 'Unit 1.jpg', text: 'apple: quả táo' }], count: 2 },
      }),
      202,
    );
    expect(job.courseId).toBeNull();
    await wait(1500);
    const { drafts } = ok(
      flashcardDraftListSchema,
      await call('GET', `/api/v1/flashcards/drafts?aiJobId=${job.id}`, { token }),
    );
    expect(drafts).toHaveLength(2);
    expect(drafts[0]!.courseId).toBeNull();
  });

  it('thuật ngữ, thống kê, mục đã lưu và trò chơi đúng contracts', async () => {
    const { accessToken: token } = await login();
    const courseId = ok(
      userPrefsSchema,
      await call('GET', '/api/v1/auth/me/prefs', { token }),
    ).activeCourseId!;
    const { concepts } = ok(
      conceptListSchema,
      await call('GET', `/api/v1/courses/${courseId}/concepts`, { token }),
    );
    const deckPath = `/api/v1/courses/${courseId}/concepts/deck`;
    expect(ok(conceptDeckResultSchema, await call('POST', deckPath, { token })).added).toBe(
      concepts.length,
    );
    expect(ok(conceptDeckResultSchema, await call('POST', deckPath, { token })).added).toBe(0);
    ok(studyStatsSchema, await call('GET', '/api/v1/progress/stats', { token }));
    expect(ok(gameStateSchema, await call('GET', '/api/v1/game', { token })).quests).toHaveLength(
      3,
    );
    const minutes = async () =>
      ok(progressOverviewSchema, await call('GET', '/api/v1/progress/overview', { token }))
        .minutesToday;
    const before = await minutes();
    const body = { id: randomUUID(), durationMs: 120_000, readAt: new Date().toISOString() };
    await call('POST', '/api/v1/progress/readings', { token, body });
    await call('POST', '/api/v1/progress/readings', { token, body });
    expect(await minutes()).toBe(before + 2);

    const { lessons } = ok(
      z.object({ lessons: z.array(lessonSummarySchema) }),
      await call('GET', `/api/v1/courses/${courseId}/lessons`, { token }),
    );
    const saved = ok(
      bookmarkSchema,
      await call('POST', '/api/v1/bookmarks', {
        token,
        body: { lessonId: lessons[0]!.id, note: 'xem lại' },
      }),
    );
    expect(
      ok(bookmarkListSchema, await call('GET', '/api/v1/bookmarks', { token })).bookmarks,
    ).toEqual([saved]);
    await call('DELETE', `/api/v1/bookmarks/${saved.id}`, { token });
    expect(
      ok(bookmarkListSchema, await call('GET', '/api/v1/bookmarks', { token })).bookmarks,
    ).toEqual([]);
  });

  it('feedback và đổi mật khẩu', async () => {
    const { accessToken: token } = await login();
    expect(
      (
        await call('POST', '/api/v1/feedback', {
          token,
          body: { topic: 'POMODORO', answers: [{ question: 'USEFULNESS', score: 5 }] },
        })
      ).json,
    ).toEqual({ saved: 1 });
    expect(
      (
        await call('POST', '/api/v1/auth/change-password', {
          token,
          body: { currentPassword: 'sai', newPassword: 'Moi@12345' },
        })
      ).status,
    ).toBe(401);
    ok(
      nativeAuthResponseSchema,
      await call('POST', '/api/v1/auth/change-password', {
        token,
        body: { currentPassword: 'Demo@12345', newPassword: 'Moi@12345' },
      }),
    );
    await login('demo@learn.ai', 'Moi@12345');
    await call('POST', '/__mock/reset');
  });
});

describe('khoá mẫu nhiều chương', () => {
  const pathOf = async (token: string, id: string) =>
    ok(coursePathSchema, await call('GET', `/api/v1/courses/${id}/path`, { token }));
  const web = async (token: string) => {
    const ws = await call('GET', '/api/v1/workspace', { token });
    return ws.json.courses.find((c: { title: string }) => c.title.startsWith('IE104'));
  };

  it('có đủ trạng thái chương và là khoá đang học', async () => {
    const { accessToken: token } = await login();
    const course = await web(token);
    const { units } = await pathOf(token, course.id);
    expect(units.map((u) => [u.status, u.lessons.length > 0])).toEqual([
      ['READY', true],
      ['READY', true],
      ['READY', true],
      ['PENDING', false],
      ['FAILED', false],
      ['GENERATING', false],
      ['PENDING', false],
    ]);
    expect(units[0]).toMatchObject({ mastered: true, completedCount: units[0]!.lessonCount });
    expect(units.every((u) => u.guidebookMd)).toBe(true);
    expect(units[4]!.generation!.error).toBeTruthy();
    expect(units[5]!.generation!.stuck).toBe(true);
    const prefs = await call('GET', '/api/v1/auth/me/prefs', { token });
    expect(prefs.json.activeCourseId).toBe(course.id);
  });

  it('Tạo chương: trừ credit, đang tạo rồi có bài; bấm lại lúc đang tạo không trừ lần hai', async () => {
    const { accessToken: token } = await login();
    const course = await web(token);
    const unit = (await pathOf(token, course.id)).units[3]!;
    const balance = async () => (await call('GET', '/api/v1/credits', { token })).json.balance;
    const before = await balance();
    const gen = () => call('POST', `/api/v1/ai/units/${unit.id}/generate`, { token });
    ok(aiJobSummarySchema, await gen(), 202);
    ok(aiJobSummarySchema, await gen(), 202);
    expect(before - (await balance())).toBe(3000);
    expect((await pathOf(token, course.id)).units[3]!.status).toBe('GENERATING');
    await wait(1400);
    const done = (await pathOf(token, course.id)).units[3]!;
    expect(done.status).toBe('READY');
    expect(done.lessons.length).toBeGreaterThan(0);
  });

  it('Tạo lại bài hỏng: miễn phí, chương vẫn học được, xong thì hết thiếu', async () => {
    const { accessToken: token } = await login();
    const course = await web(token);
    const find = async () =>
      (await pathOf(token, course.id)).units.find((u) => u.title.startsWith('CSS'))!;
    const before = await find();
    expect(before.generation!.missing).toBe(1);
    const balance = async () => (await call('GET', '/api/v1/credits', { token })).json.balance;
    const credits = await balance();
    ok(
      aiJobSummarySchema,
      await call('POST', `/api/v1/ai/units/${before.id}/generate`, { token }),
      202,
    );
    const during = await find();
    expect(during.status).toBe('READY');
    expect(during.generation).toMatchObject({ retrying: true, missing: 1 });
    await wait(1400);
    const after = await find();
    expect(after.lessons).toHaveLength(before.lessons.length + 1);
    expect(after.generation?.missing ?? 0).toBe(0);
    expect(await balance()).toBe(credits);
  });

  it('đổi ảnh và tên viết tắt', async () => {
    const { accessToken: token } = await login();
    const course = await web(token);
    const patch = (body: unknown) => call('PATCH', `/api/v1/courses/${course.id}`, { token, body });
    const coverImage = 'data:image/png;base64,AAAA';
    expect(ok(courseDetailSchema, await patch({ code: 'WEB', coverImage }))).toMatchObject({
      code: 'WEB',
      coverImage,
    });
    expect(await web(token)).toMatchObject({ code: 'WEB', coverImage });
    expect((await patch({ code: 'QUÁDÀIQUÁ' })).status).toBe(422);
    await patch({ code: null, coverImage: null });
  });
});

describe('chia sẻ khoá học', () => {
  it('người khác vào bằng link chỉ đọc; tự rời thì mất quyền', async () => {
    const { accessToken: owner } = await login();
    const email = 'nhan-link@learn.ai';
    await call('POST', '/api/v1/auth/register', {
      body: { email, password: 'Demo@12345', displayName: 'Bạn Nhận' },
    });
    const guest = ok(
      nativeAuthResponseSchema,
      await call('POST', '/api/v1/auth/verify-email', { body: { email, code: '123456' } }),
    ).accessToken;
    const [course] = (await call('GET', '/api/v1/workspace', { token: owner })).json.courses;
    const path = `/api/v1/courses/${course.id}`;
    const { url } = (await call('POST', `${path}/share-link`, { token: owner })).json.link;
    // Đi qua Bluetooth (UUID 16 byte) phải còn nguyên.
    const viaBle = tokenToUuid(shareTokenFromUrl(url)!);
    expect(
      shareTokenFromDevice({ serviceUUIDs: [NEARBY_SERVICE_UUID, viaBle], serviceData: [] }),
    ).toBe(shareTokenFromUrl(url));
    const share = `/api/v1/share/${String(url).split('/').pop()}`;

    expect((await call('GET', path, { token: guest })).status).toBe(404);
    expect(ok(sharePreviewSchema, await call('GET', share, { token: guest })).title).toBe(
      course.title,
    );
    expect((await call('POST', `${share}/join`, { token: guest })).json.access).toBe('VIEWER');
    expect(ok(courseDetailSchema, await call('GET', path, { token: guest })).access).toBe('VIEWER');
    expect((await call('GET', `${path}/documents`, { token: guest })).status).toBe(404);
    expect((await call('GET', `${path}/members`, { token: owner })).json.members).toHaveLength(1);
    await call('DELETE', `${path}/membership`, { token: guest });
    expect((await call('GET', path, { token: guest })).status).toBe(404);

    // Chặn chủ khoá: link cũ hết vào được cho tới khi bỏ chặn.
    await call('POST', `${share}/join`, { token: guest });
    const { ownerId } = ok(courseDetailSchema, await call('GET', path, { token: guest }));
    await call('POST', `/api/v1/blocks/${ownerId}`, { token: guest });
    expect((await call('GET', path, { token: guest })).status).toBe(404);
    expect((await call('POST', `${share}/join`, { token: guest })).status).toBe(404);
    const { blocked } = ok(
      blockedUsersSchema,
      await call('GET', '/api/v1/blocks', { token: guest }),
    );
    expect(blocked.map((b) => b.userId)).toEqual([ownerId]);
    await call('DELETE', `/api/v1/blocks/${ownerId}`, { token: guest });
    expect((await call('POST', `${share}/join`, { token: guest })).status).toBe(200);
  });
});

it('lịch học: ngày có nộp bài trong dữ liệu mẫu', async () => {
  const { accessToken: token } = await login();
  const c = ok(studyCalendarSchema, await call('GET', '/api/v1/progress/calendar', { token }));
  expect(c.studied.length).toBeGreaterThan(0);
  expect(c.studied.every((d) => d <= c.today)).toBe(true);
});
