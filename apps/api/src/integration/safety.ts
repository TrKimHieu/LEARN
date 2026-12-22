import { createHash } from 'crypto';
import Redis from 'ioredis';
import { moveCredits, newId, prisma } from '@learn/db';

/** Cấp credit cho người dùng của test. */
export function grantCredits(userId: string, amount: number): Promise<boolean> {
  return prisma.$transaction((tx) =>
    moveCredits(tx, { userId, type: 'ADJUST', amount, refKey: `test:${newId()}` }),
  );
}

/** Integration suites create/delete users; never run them on an existing application DB. */
export function requireSandbox(): string {
  const database = process.env.DATABASE_URL;
  if (
    process.env.NODE_ENV !== 'test' ||
    database !== 'postgresql://learn_m1:learn_m1@127.0.0.1:15432/learn_m1?schema=public'
  ) {
    throw new Error(
      'Integration tests require the isolated M1 sandbox. Run npm run sandbox:verify.',
    );
  }
  return 'http://127.0.0.1:4400';
}

export async function deleteFixtureCourses(
  ownerId: string | undefined,
  remove: (ownerId: string) => Promise<unknown>,
): Promise<void> {
  if (!ownerId) return;
  await remove(ownerId);
}

/** Cả bộ test chạy từ một IP trong vài giây nên dễ chạm giới hạn tần suất: xoá đúng cửa sổ đếm của một route. */
export async function resetRateWindow(route: string): Promise<void> {
  const redis = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
  try {
    const keys = await redis.keys(`rl:*${route}*`);
    if (keys.length) await redis.del(...keys);
  } finally {
    redis.disconnect();
  }
}

/**
 * Đăng ký rồi xác minh email bằng một mã OTP cấy thẳng vào Redis (máy chủ chỉ lưu SHA-256
 * của mã) — đăng ký một mình không còn cấp phiên. Nhận đúng `init` của lời gọi register cũ và
 * trả về Response của `POST /auth/verify-email` (200, mang phiên như login).
 */
export async function registerVerified(apiUrl: string, init: RequestInit): Promise<Response> {
  await resetRateWindow('register');
  const reg = await fetch(`${apiUrl}/api/v1/auth/register`, init);
  if (reg.status !== 201) throw new Error(`register ${reg.status}: ${await reg.text()}`);
  const { user } = (await reg.json()) as { user: { id: string; email: string } };
  const code = '424242';
  const redis = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
  try {
    await redis.set(
      `otp:verify:${user.id}`,
      createHash('sha256').update(code).digest('hex'),
      'EX',
      900,
    );
  } finally {
    redis.disconnect();
  }
  return fetch(`${apiUrl}/api/v1/auth/verify-email`, {
    method: 'POST',
    headers: init.headers,
    body: JSON.stringify({ email: user.email, code }),
  });
}
