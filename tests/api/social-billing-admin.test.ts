import { beforeAll, describe, expect, it } from 'vitest';
import {
  adminToken,
  assertLocal,
  courseWithLessons,
  http,
  registerUser,
  resetThrottle,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

describe('Bạn bè và bảng xếp hạng', () => {
  let a: TestUser;
  let b: TestUser;
  let aCode: string;
  let bCode: string;
  beforeAll(async () => {
    a = await registerUser('soc-a', 'An');
    b = await registerUser('soc-b', 'Bình');
    aCode = (await http('GET', '/friends', { token: a.token })).body.myCode;
    bCode = (await http('GET', '/friends', { token: b.token })).body.myCode;
  });

  it('TC-SOCIAL-01 mỗi người có mã mời gồm 8 ký tự', () => {
    expect(aCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(bCode).not.toBe(aCode);
  });
  it('TC-SOCIAL-02 mời bằng mã của chính mình bị từ chối 400', async () => {
    resetThrottle();
    expect(
      (await http('POST', '/friends/invite', { token: a.token, body: { code: aCode } })).status,
    ).toBe(400);
  });
  it('TC-SOCIAL-03 mã mời không tồn tại trả 404', async () => {
    expect(
      (await http('POST', '/friends/invite', { token: a.token, body: { code: 'ZZZZZZZZ' } }))
        .status,
    ).toBe(404);
  });
  it('TC-SOCIAL-04 mời bằng email luôn trả cùng thông báo, không lộ email có tồn tại hay không', async () => {
    const x = await http('POST', '/friends/invite', {
      token: a.token,
      body: { email: 'khong-ton-tai@apitest.local' },
    });
    const y = await http('POST', '/friends/invite', { token: a.token, body: { email: b.email } });
    expect(x.status).toBe(y.status);
    expect(x.body.message).toBe(y.body.message);
  });
  it('TC-SOCIAL-05 lời mời gửi bằng mã hiện ở danh sách đến của người nhận và đi của người gửi', async () => {
    const p = await registerUser('soc-p', 'Phúc');
    const q = await registerUser('soc-q', 'Quang');
    const qCode = (await http('GET', '/friends', { token: q.token })).body.myCode;
    expect(
      (await http('POST', '/friends/invite', { token: p.token, body: { code: qCode } })).status,
    ).toBe(201);
    expect((await http('GET', '/friends', { token: q.token })).body.incoming).toHaveLength(1);
    expect((await http('GET', '/friends', { token: p.token })).body.outgoing).toHaveLength(1);
  });
  it('TC-SOCIAL-06 hủy lời mời đã gửi', async () => {
    const p = await registerUser('soc-p2');
    const q = await registerUser('soc-q2');
    const qCode = (await http('GET', '/friends', { token: q.token })).body.myCode;
    await http('POST', '/friends/invite', { token: p.token, body: { code: qCode } });
    const id = (await http('GET', '/friends', { token: p.token })).body.outgoing[0].id;
    expect(
      (await http('DELETE', `/friends/requests/${id}`, { token: p.token })).status,
    ).toBeLessThan(300);
    expect((await http('GET', '/friends', { token: q.token })).body.incoming).toHaveLength(0);
  });
  it('TC-SOCIAL-07 chấp nhận lời mời thì hai bên trở thành bạn và thấy nhau', async () => {
    resetThrottle();
    await http('POST', '/friends/invite', { token: a.token, body: { code: bCode } });
    const reqId = (await http('GET', '/friends', { token: b.token })).body.incoming[0].id;
    expect(
      (await http('POST', `/friends/requests/${reqId}/accept`, { token: b.token })).status,
    ).toBeLessThan(300);
    expect(
      (await http('GET', '/friends', { token: a.token })).body.friends.map((f: Json) => f.userId),
    ).toContain(b.id);
    expect(
      (await http('GET', '/friends', { token: b.token })).body.friends.map((f: Json) => f.userId),
    ).toContain(a.id);
  });
  it('TC-SOCIAL-08 bảng xếp hạng tuần gồm bản thân và bạn bè', async () => {
    const r = await http('GET', '/friends/leaderboard', { token: a.token });
    expect(r.status).toBe(200);
    expect(r.body.entries.find((e: Json) => e.me)).toMatchObject({ userId: a.id });
    expect(r.body.entries.map((e: Json) => e.userId)).toContain(b.id);
  });
  it('TC-SOCIAL-09 đổi mã mời cho mã mới khác mã cũ', async () => {
    resetThrottle();
    const r = await http('POST', '/friends/code/rotate', { token: b.token });
    expect(r.status).toBeLessThan(300);
    expect(r.body.myCode).not.toBe(bCode);
  });
  it('TC-SOCIAL-10 hủy kết bạn thì hai bên không còn thấy nhau', async () => {
    expect((await http('DELETE', `/friends/${b.id}`, { token: a.token })).status).toBeLessThan(300);
    expect((await http('GET', '/friends', { token: a.token })).body.friends).toHaveLength(0);
    expect((await http('GET', '/friends', { token: b.token })).body.friends).toHaveLength(0);
  });
});

describe('Gói và thanh toán (chế độ demo)', () => {
  it('TC-BILL-01 danh sách gói công khai gồm FREE, PRO, TEAM không cần đăng nhập', async () => {
    const r = await http('GET', '/plans');
    expect(r.status).toBe(200);
    expect(r.body.map((p: Json) => p.code)).toEqual(['FREE', 'PRO', 'TEAM']);
    expect(r.body[0].priceCents).toBe(0);
  });
  it('TC-BILL-02 người dùng mới ở gói FREE, trạng thái ACTIVE, chế độ demo', async () => {
    const u = await registerUser('bill1');
    const r = await http('GET', '/subscription', { token: u.token });
    expect(r.body).toMatchObject({
      planCode: 'FREE',
      status: 'ACTIVE',
      billingMode: 'demo',
      cancelAtPeriodEnd: false,
    });
  });
  it('TC-BILL-03 thanh toán demo nâng lên PRO và nâng hạn mức', async () => {
    const u = await registerUser('bill2');
    const c = await http('POST', '/subscription/checkout', {
      token: u.token,
      body: { planCode: 'PRO' },
    });
    expect(c.status).toBe(201);
    expect(c.body.mode).toBe('demo');
    const s = await http('GET', '/subscription', { token: u.token });
    expect(s.body.planCode).toBe('PRO');
    expect(s.body.usage.COURSES_CREATED.limit).toBe(50);
  });
  it('TC-BILL-04 mã gói không tồn tại trả 404', async () => {
    const u = await registerUser('bill3');
    expect(
      (
        await http('POST', '/subscription/checkout', {
          token: u.token,
          body: { planCode: 'KHONG-CO' },
        })
      ).status,
    ).toBe(404);
  });
  it('TC-BILL-05 thân checkout có trường lạ bị từ chối 400', async () => {
    const u = await registerUser('bill4');
    expect(
      (
        await http('POST', '/subscription/checkout', {
          token: u.token,
          body: { planCode: 'PRO', priceCents: 0 },
        })
      ).status,
    ).toBe(400);
  });
  it('TC-BILL-06 webhook Stripe không có chữ ký bị từ chối 400', async () => {
    const r = await http('POST', '/webhooks/stripe', {
      body: { type: 'checkout.session.completed' },
    });
    expect(r.status).toBe(400);
    expect(r.body.received).toBe(false);
  });
  it('TC-BILL-07 huỷ gói PRO đặt cancelAtPeriodEnd, vẫn dùng đến hết kỳ', async () => {
    const u = await registerUser('bill5');
    await http('POST', '/subscription/checkout', { token: u.token, body: { planCode: 'PRO' } });
    const c = await http('POST', '/subscription/cancel', { token: u.token });
    expect(c.status).toBeLessThan(300);
    const s = await http('GET', '/subscription', { token: u.token });
    expect(s.body).toMatchObject({ planCode: 'PRO', status: 'ACTIVE', cancelAtPeriodEnd: true });
  });
  it('TC-BILL-08 checkout cần đăng nhập', async () => {
    expect(
      (await http('POST', '/subscription/checkout', { body: { planCode: 'PRO' } })).status,
    ).toBe(401);
  });
});

describe('Quản trị', () => {
  let admin: string;
  beforeAll(async () => {
    admin = await adminToken();
  });

  it('TC-ADMIN-01 tài khoản admin mẫu đăng nhập được và có role ADMIN', async () => {
    const me = await http('GET', '/auth/me', { token: admin });
    expect(me.body.user.role).toBe('ADMIN');
  });
  it('TC-ADMIN-02 số liệu tổng quan có tổng người dùng, khóa học, job AI, chi phí', async () => {
    const r = await http('GET', '/admin/metrics', { token: admin });
    expect(r.status).toBe(200);
    expect(r.body.totals).toEqual(
      expect.objectContaining({
        users: expect.any(Number),
        courses: expect.any(Number),
        aiJobs: expect.any(Number),
        totalCostUsd: expect.any(Number),
      }),
    );
    expect(r.body.totals.users).toBeGreaterThan(0);
  });
  it('TC-ADMIN-03 danh sách người dùng có role, số khóa học và gói', async () => {
    const r = await http('GET', '/admin/users', { token: admin });
    expect(r.status).toBe(200);
    expect(r.body.users[0]).toEqual(
      expect.objectContaining({
        email: expect.any(String),
        role: expect.any(String),
        courseCount: expect.any(Number),
        subscriptionCode: expect.any(String),
      }),
    );
    expect(JSON.stringify(r.body)).not.toMatch(/passwordHash/);
  });
  it('TC-ADMIN-04 danh sách khóa học của mọi người dùng kèm email chủ sở hữu', async () => {
    const r = await http('GET', '/admin/courses', { token: admin });
    expect(r.body.courses[0]).toHaveProperty('ownerEmail');
  });
  it('TC-ADMIN-05 danh sách gói đăng ký của người dùng', async () => {
    const r = await http('GET', '/admin/subscriptions', { token: admin });
    expect(r.body.subscriptions[0]).toEqual(
      expect.objectContaining({
        email: expect.any(String),
        planCode: expect.any(String),
        status: expect.any(String),
      }),
    );
  });
  it('TC-ADMIN-06 danh sách job AI có email người yêu cầu và tên khóa học', async () => {
    await courseWithLessons((await registerUser('adm-ai')).token);
    const r = await http('GET', '/admin/ai-jobs', { token: admin });
    expect(r.body.jobs.length).toBeGreaterThan(0);
    expect(r.body.jobs[0]).toEqual(
      expect.objectContaining({
        requesterEmail: expect.any(String),
        courseTitle: expect.any(String),
        status: expect.any(String),
      }),
    );
  });
  it('TC-ADMIN-07 chạy lại job chỉ được phép với job đã thất bại (job thành công trả 409)', async () => {
    const jobs = (await http('GET', '/admin/ai-jobs', { token: admin })).body.jobs;
    const ok = jobs.find((j: Json) => j.status === 'SUCCEEDED');
    const r = await http('POST', `/admin/ai-jobs/${ok.id}/retry`, { token: admin });
    expect(r.status).toBe(409);
  });
  it('TC-ADMIN-08 nhật ký kiểm toán của job và tổng hợp feedback trả cấu trúc hợp lệ', async () => {
    const jobs = (await http('GET', '/admin/ai-jobs', { token: admin })).body.jobs;
    const audit = await http('GET', `/admin/ai-jobs/${jobs[0].id}/audit-log`, { token: admin });
    expect(audit.status).toBe(200);
    expect(Array.isArray(audit.body.entries)).toBe(true);
    const fb = await http('GET', '/admin/feedback', { token: admin });
    expect(fb.body).toEqual(
      expect.objectContaining({ stats: expect.any(Array), comments: expect.any(Array) }),
    );
  });
});

describe('Hệ thống và góp ý', () => {
  it('TC-SYS-01 GET /health trả ok kèm uptime', async () => {
    const r = await http('GET', '/health');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'ok' });
    expect(r.body.uptimeSec).toBeGreaterThanOrEqual(0);
  });
  it('TC-SYS-02 GET /health/ready báo database, redis, storage đều up', async () => {
    const r = await http('GET', '/health/ready');
    expect(r.body).toMatchObject({
      status: 'ready',
      checks: { database: 'up', redis: 'up', storage: 'up' },
    });
  });
  it('TC-SYS-03 GET /meta trả phiên bản API và phiên bản mobile tối thiểu', async () => {
    const r = await http('GET', '/meta');
    expect(r.body).toMatchObject({
      apiVersion: 'v1',
      minMobileVersion: expect.stringMatching(/^\d+\.\d+\.\d+$/),
    });
    expect(r.body.contractsHash).toBeTruthy();
  });
  it('TC-SYS-04 đường dẫn không tồn tại trả 404 dạng JSON lỗi chuẩn', async () => {
    const r = await http('GET', '/khong-co-duong-dan-nay');
    expect(r.status).toBe(404);
  });
  it('TC-SYS-05 gửi góp ý cho một bài học hợp lệ', async () => {
    const u = await registerUser('fb1');
    const c = await courseWithLessons(u.token);
    const r = await http('POST', '/feedback', {
      token: u.token,
      body: {
        topic: 'LESSON',
        subjectId: c.lessons[0].id,
        answers: [
          { question: 'QUALITY', score: 5 },
          { question: 'UNDERSTANDING', score: 4 },
        ],
        comment: 'Bài dễ hiểu',
      },
    });
    expect(r.status).toBeLessThan(300);
  });
  it('TC-SYS-06 điểm góp ý ngoài khoảng 1–5 bị từ chối 400', async () => {
    const u = await registerUser('fb2');
    const r = await http('POST', '/feedback', {
      token: u.token,
      body: { topic: 'LESSON', answers: [{ question: 'QUALITY', score: 9 }] },
    });
    expect(r.status).toBe(400);
  });
});
