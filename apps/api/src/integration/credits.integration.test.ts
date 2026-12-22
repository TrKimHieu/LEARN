import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InsufficientCreditsError, moveCredits, newId, prisma, refundJobCredits } from '@learn/db';
import { deleteFixtureCourses, grantCredits, registerVerified, requireSandbox } from './safety';

const API_URL = requireSandbox();
/** Trùng `scripts/sandbox/config.mjs`. */
const SEPAY_KEY = 'sandbox-sepay-key';

/** Credit là tiền: kiểm trên database thật vì lỗi cần bắt là hai request đụng nhau. */
describe('Credit', () => {
  const email = `credit-it-${Date.now()}@learn.ai`;
  let token: string;
  let userId: string;
  let courseId: string;

  const call = (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) =>
    fetch(`${API_URL}/api/v1${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const balance = async () =>
    (await prisma.creditAccount.findUnique({ where: { userId } }))?.balance ?? 0;
  const sepay = (
    event: { content: string; transferAmount: number; id?: number; transferType?: string },
    key = SEPAY_KEY,
  ) =>
    call(
      'POST',
      '/webhooks/sepay',
      { id: Math.floor(Math.random() * 1e12), transferType: 'in', referenceCode: 'FT1', ...event },
      { Authorization: `Apikey ${key}` },
    );
  const newOrder = async (packageCode: string) => {
    const res = await call('POST', '/credits/orders', { packageCode });
    expect(res.status).toBe(201);
    return (await res.json()) as { id: string; code: string; credits: number; amountVnd: number };
  };

  beforeAll(async () => {
    const reg = await registerVerified(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Credit@12345', displayName: 'Credit Test' }),
    });
    token = ((await reg.json()) as { accessToken: string }).accessToken;
    userId = (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
    courseId = (
      await prisma.course.create({ data: { ownerId: userId, title: 'Credit', language: 'vi' } })
    ).id;
  });

  afterAll(async () => {
    await prisma.aIJob.deleteMany({ where: { requestedById: userId } });
    await deleteFixtureCourses(userId, (ownerId) =>
      prisma.course.deleteMany({ where: { ownerId } }),
    );
    await prisma.user.deleteMany({ where: { email } });
  });

  it('tài khoản mới được tặng 10.000 credit khi xác minh email', async () => {
    expect(await balance()).toBe(10_000);
    await grantCredits(userId, -10_000); // các test sau tính từ số dư 0
  });

  it('không có credit: sinh chương trả 402 và không để lại job', async () => {
    const unit = await prisma.unit.create({
      data: { courseId, orderIndex: 0, title: 'C1', status: 'PENDING' },
    });
    const res = await call('POST', `/ai/units/${unit.id}/generate`);
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({
      code: 'INSUFFICIENT_CREDITS',
      meta: { required: 3_000, balance: 0 },
    });
    expect(await prisma.aIJob.count({ where: { courseId } })).toBe(0);
  });

  it('đủ tiền cho một chương, sinh hai chương cùng lúc: chỉ một lượt được, số dư không âm', async () => {
    await grantCredits(userId, 3_000);
    const units = await Promise.all(
      [1, 2].map((orderIndex) =>
        prisma.unit.create({
          data: { courseId, orderIndex, title: `C${orderIndex}`, status: 'PENDING' },
        }),
      ),
    );
    const res = await Promise.all(units.map((u) => call('POST', `/ai/units/${u.id}/generate`)));
    expect(res.map((r) => r.status).sort()).toEqual([201, 402]);
    expect(await prisma.creditTransaction.count({ where: { userId, type: 'SPEND' } })).toBe(1);
    expect(await balance()).toBeGreaterThanOrEqual(0);
    // Chương không có tài liệu nên job hỏng: worker phải tự hoàn đủ tiền.
    await vi.waitFor(async () => expect(await balance()).toBe(3_000), {
      timeout: 20_000,
      interval: 200,
    });
  }, 30_000);

  it('hoàn credit của một job đúng một lần dù gọi đồng thời', async () => {
    await grantCredits(userId, 10_000);
    const jobId = newId();
    await prisma.$transaction((tx) =>
      moveCredits(tx, { userId, type: 'SPEND', amount: -5_000, refKey: `spend:${jobId}` }),
    );
    const before = await balance();
    const refunds = await Promise.all(
      [1, 2, 3].map(() => prisma.$transaction((tx) => refundJobCredits(tx, jobId))),
    );
    expect(refunds.filter(Boolean)).toHaveLength(1);
    expect(await balance()).toBe(before + 5_000);
  });

  it('không cho số dư âm', async () => {
    const have = await balance();
    await expect(
      prisma.$transaction((tx) =>
        moveCredits(tx, { userId, type: 'SPEND', amount: -have - 1, refKey: `x:${newId()}` }),
      ),
    ).rejects.toBeInstanceOf(InsufficientCreditsError);
  });

  it('demo-pay bấm hai lần cùng lúc chỉ cộng một lần', async () => {
    const order = await newOrder('P20');
    const before = await balance();
    await Promise.all([1, 2].map(() => call('POST', `/credits/orders/${order.id}/demo-pay`)));
    expect(await balance()).toBe(before + order.credits);
  });

  it('webhook SePay: sai khoá 401, thiếu tiền không cộng, đủ tiền cộng một lần dù gửi lại', async () => {
    const order = await newOrder('P50');
    const before = await balance();
    const content = `MBVCB.123 ${order.code.toLowerCase()} chuyen tien`;

    expect((await sepay({ content, transferAmount: order.amountVnd }, 'sai')).status).toBe(401);
    expect((await sepay({ content, transferAmount: order.amountVnd - 1 })).status).toBe(200);
    expect(await balance()).toBe(before);

    const id = Math.floor(Math.random() * 1e12);
    const sent = await Promise.all(
      [1, 2, 3].map(() => sepay({ id, content, transferAmount: order.amountVnd })),
    );
    expect(sent.every((r) => r.status === 200)).toBe(true);
    expect(await balance()).toBe(before + order.credits);
  });

  it('không xem hay trả được đơn của người khác; người thường không vào được API quản trị', async () => {
    const other = await prisma.user.create({
      data: { email: `other-${newId()}@example.invalid`, displayName: 'O', passwordHash: 'x' },
    });
    const order = await prisma.creditOrder.create({
      data: {
        userId: other.id,
        code: `LEARN${newId().slice(-8)}`,
        packageCode: 'P20',
        credits: 20_000,
        amountVnd: 20_000,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    expect((await call('GET', `/credits/orders/${order.id}`)).status).toBe(404);
    expect((await call('POST', `/credits/orders/${order.id}/demo-pay`)).status).toBe(404);
    expect((await call('GET', '/admin/credit-orders')).status).toBe(403);
    expect((await call('POST', `/admin/credit-orders/${order.id}/settle`)).status).toBe(403);
    await prisma.user.delete({ where: { id: other.id } });
  });

  it('sổ cái khớp số dư', async () => {
    const sum = await prisma.creditTransaction.aggregate({
      where: { userId },
      _sum: { amount: true },
    });
    expect(sum._sum.amount).toBe(await balance());
  });
});
