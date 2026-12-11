import { beforeAll, describe, expect, it } from 'vitest';
import {
  addCard,
  assertLocal,
  courseWithLessons,
  createCourse,
  createDeck,
  http,
  registerUser,
  resetThrottle,
  sampleText,
  uniqueEmail,
  uuid,
  waitJob,
  ZERO_UUID,
  type TestUser,
} from './helpers';

beforeAll(assertLocal);

describe('Bảo mật: phân quyền theo chủ sở hữu (IDOR)', () => {
  let a: TestUser;
  let b: TestUser;
  let courseId: string;
  let lessonId: string;
  let docId: string;
  let deckId: string;
  let cardId: string;
  let jobId: string;
  let questionId: string;
  let optionId: string;

  beforeAll(async () => {
    a = await registerUser('sec-a');
    b = await registerUser('sec-b');
    const c = await courseWithLessons(a.token);
    courseId = c.course.id;
    lessonId = c.lessons[0].id;
    docId = (await http('GET', `/courses/${courseId}/documents`, { token: a.token })).body
      .documents[0].id;
    deckId = (await createDeck(a.token, 'Bộ của A', courseId)).id;
    cardId = (await addCard(a.token, deckId)).id;
    jobId = (await http('GET', '/ai/jobs', { token: a.token })).body.jobs[0].id;
    const ex = (await http('GET', `/lessons/${lessonId}/exercise`, { token: a.token })).body;
    questionId = ex.questions[0].id;
    optionId = ex.questions[0].options[0].id;
  });

  it('TC-SEC-01 người dùng B không xem được khóa học của A (IDOR)', async () => {
    expect((await http('GET', `/courses/${courseId}`, { token: b.token })).status).toBe(404);
  });
  it('TC-SEC-02 B không sửa được khóa học của A', async () => {
    expect(
      (await http('PATCH', `/courses/${courseId}`, { token: b.token, body: { title: 'Bị chiếm' } }))
        .status,
    ).toBe(404);
    expect((await http('GET', `/courses/${courseId}`, { token: a.token })).body.title).toBe(
      'Mạng máy tính',
    );
  });
  it('TC-SEC-03 B không xóa được khóa học của A', async () => {
    expect((await http('DELETE', `/courses/${courseId}`, { token: b.token })).status).toBe(404);
    expect((await http('GET', `/courses/${courseId}`, { token: a.token })).status).toBe(200);
  });
  it('TC-SEC-04 B không xem được danh sách tài liệu của khóa học của A', async () => {
    const r = await http('GET', `/courses/${courseId}/documents`, { token: b.token });
    expect([403, 404]).toContain(r.status);
  });
  it('TC-SEC-05 B không thêm được tài liệu vào khóa học của A', async () => {
    const text = sampleText(3, uuid());
    const r = await http('POST', `/courses/${courseId}/documents/text`, {
      token: b.token,
      body: {
        filename: 'x.txt',
        sourceMimeType: 'text/plain',
        sourceSizeBytes: text.length,
        method: 'TEXT',
        pages: [{ page: null, text }],
      },
    });
    expect([403, 404]).toContain(r.status);
  });
  it('TC-SEC-06 B không xóa hay tải được tài liệu của A', async () => {
    expect((await http('DELETE', `/documents/${docId}`, { token: b.token })).status).toBe(404);
    expect((await http('GET', `/documents/${docId}/download`, { token: b.token })).status).toBe(
      404,
    );
  });
  it('TC-SEC-07 B không đọc được bài học và bài tập của A', async () => {
    expect((await http('GET', `/courses/${courseId}/lessons`, { token: b.token })).status).toBe(
      404,
    );
    expect(
      (await http('GET', `/courses/${courseId}/lessons/${lessonId}`, { token: b.token })).status,
    ).toBe(404);
    expect((await http('GET', `/lessons/${lessonId}/exercise`, { token: b.token })).status).toBe(
      404,
    );
  });
  it('TC-SEC-08 B không xem/sửa/xóa bộ thẻ và thẻ của A', async () => {
    expect((await http('GET', `/decks/${deckId}/cards`, { token: b.token })).status).toBe(404);
    expect(
      (await http('PATCH', `/decks/${deckId}`, { token: b.token, body: { title: 'x' } })).status,
    ).toBe(404);
    expect((await http('DELETE', `/decks/${deckId}`, { token: b.token })).status).toBe(404);
    expect(
      (await http('PATCH', `/cards/${cardId}`, { token: b.token, body: { front: 'x' } })).status,
    ).toBe(404);
    expect((await http('DELETE', `/cards/${cardId}`, { token: b.token })).status).toBe(404);
  });
  it('TC-SEC-09 B không ôn được thẻ của A', async () => {
    const r = await http('POST', `/cards/${cardId}/review`, {
      token: b.token,
      body: { grade: 'GOOD', reviewedAt: new Date().toISOString() },
    });
    expect(r.status).toBe(404);
  });
  it('TC-SEC-10 B không nộp được bài tập của A', async () => {
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: b.token,
      body: { answers: [{ type: 'MULTIPLE_CHOICE', questionId, optionId }] },
    });
    expect(r.status).toBe(404);
  });
  it('TC-SEC-11 B không xem hay hủy được job AI của A', async () => {
    expect((await http('GET', `/ai/jobs/${jobId}`, { token: b.token })).status).toBe(404);
    expect((await http('POST', `/ai/jobs/${jobId}/cancel`, { token: b.token })).status).toBe(404);
  });
  it('TC-SEC-12 B không sinh được bài học hay thẻ cho khóa học của A', async () => {
    expect(
      (await http('POST', `/ai/courses/${courseId}/generate-lessons`, { token: b.token, body: {} }))
        .status,
    ).toBe(404);
    expect(
      (
        await http('POST', `/ai/courses/${courseId}/generate-flashcards`, {
          token: b.token,
          body: { lessonId, count: 3 },
        })
      ).status,
    ).toBe(404);
  });
  it('TC-SEC-13 danh sách và tiến độ của B không chứa dữ liệu của A', async () => {
    const ws = await http('GET', '/workspace', { token: b.token });
    expect(ws.body.courses).toEqual([]);
    expect((await http('GET', '/ai/jobs', { token: b.token })).body.jobs).toEqual([]);
    expect((await http('GET', '/decks', { token: b.token })).body.decks).toEqual([]);
  });
});

describe('Bảo mật: xác thực, quyền quản trị, dữ liệu đầu vào', () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await registerUser('sec-in');
  });

  it('TC-SEC-14 mọi endpoint cần đăng nhập trả 401 khi thiếu token', async () => {
    const targets: Array<[string, string]> = [
      ['GET', '/auth/me'],
      ['GET', '/workspace'],
      ['GET', '/decks'],
      ['GET', '/flashcards/due'],
      ['GET', '/reviews/queue'],
      ['GET', '/progress/overview'],
      ['GET', '/ai/jobs'],
      ['GET', '/friends'],
      ['GET', '/subscription'],
      ['GET', '/usage'],
      ['POST', '/courses'],
      ['POST', '/decks'],
      ['GET', '/admin/metrics'],
    ];
    for (const [m, p] of targets) expect((await http(m, p)).status, `${m} ${p}`).toBe(401);
  });
  it('TC-SEC-15 chuỗi SQL injection trong tiêu đề được lưu như văn bản thường, không gây lỗi 500', async () => {
    const u = await registerUser('sqli');
    const evil = '\'; DROP TABLE "Course"; --';
    const r = await http('POST', '/courses', { token: u.token, body: { title: evil } });
    expect(r.status).toBe(201);
    expect(r.body.title).toBe(evil);
    expect((await http('GET', '/workspace', { token: u.token })).status).toBe(200);
  });
  it('TC-SEC-16 chuỗi XSS được lưu nguyên văn dạng văn bản, không gây lỗi 5xx', async () => {
    const u = await registerUser('xss');
    const xss = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const r = await http('POST', '/decks', { token: u.token, body: { title: xss } });
    expect(r.status).toBe(201);
    expect(r.status).toBeLessThan(500);
    expect(r.headers.get('content-type')).toMatch(/application\/json/);
  });
  it('TC-SEC-17 endpoint quản trị trả 403 cho người học', async () => {
    for (const p of [
      '/admin/metrics',
      '/admin/users',
      '/admin/courses',
      '/admin/subscriptions',
      '/admin/ai-jobs',
      '/admin/feedback',
    ]) {
      expect((await http('GET', p, { token: user.token })).status, p).toBe(403);
    }
  });
  it('TC-SEC-18 JSON hỏng bị từ chối 400, không phải 500', async () => {
    const r = await http('POST', '/courses', { token: user.token, raw: '{"title": "thiếu ngoặc' });
    expect(r.status).toBe(400);
  });
  it('TC-SEC-19 thân yêu cầu quá lớn bị từ chối', async () => {
    const r = await http('POST', '/courses', {
      token: user.token,
      raw: JSON.stringify({ title: 'x', description: 'y'.repeat(5 * 1024 * 1024) }),
    });
    expect([400, 413]).toContain(r.status);
  });
  it('TC-SEC-20 giới hạn tần suất trả 429 ở lần đăng nhập thứ sáu', async () => {
    resetThrottle();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push(
        (
          await http('POST', '/auth/login', {
            body: { email: uniqueEmail('rl'), password: 'SaiMatKhau!1' },
          })
        ).status,
      );
    }
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
    resetThrottle();
  });
  it('TC-SEC-21 token bị sửa chữ ký hoặc nội dung bị từ chối 401', async () => {
    const [h, p, s] = user.token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url').toString()), role: 'ADMIN' }),
    ).toString('base64url');
    expect((await http('GET', '/admin/metrics', { token: `${h}.${forged}.${s}` })).status).toBe(
      401,
    );
    expect((await http('GET', '/auth/me', { token: `${h}.${p}.${s.slice(0, -2)}xx` })).status).toBe(
      401,
    );
  });
  it('TC-SEC-22 token alg=none bị từ chối 401', async () => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const none = `${enc({ alg: 'none', typ: 'JWT' })}.${enc({ sub: user.id, role: 'ADMIN', exp: 4102444800 })}.`;
    expect((await http('GET', '/auth/me', { token: none })).status).toBe(401);
  });
  it('TC-SEC-23 phản hồi không lộ x-powered-by và lỗi không lộ stack trace', async () => {
    const r = await http('GET', `/courses/${ZERO_UUID}`, { token: user.token });
    expect(r.headers.get('x-powered-by')).toBeNull();
    expect(JSON.stringify(r.body)).not.toMatch(/node_modules|\sat\s.+\(.+:\d+:\d+\)/);
    expect(r.body).toHaveProperty('requestId');
  });
});
