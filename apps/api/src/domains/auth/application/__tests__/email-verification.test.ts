import { describe, it, expect, vi } from 'vitest';
import { hashPassword } from '@learn/db';
import { AuthService } from '../auth.service';
import { hashOtp } from '../../infrastructure/repositories/email-otp';

async function setup(emailVerifiedAt: Date | null) {
  const user = {
    id: 'u1',
    email: 'a@b.vn',
    role: 'LEARNER',
    displayName: 'A',
    passwordHash: await hashPassword('pw-123456'),
    emailVerifiedAt,
    createdAt: new Date(),
  };
  const store = new Map<string, string>();
  const redis = {
    incrWithTtl: vi.fn(async () => 1),
    client: {
      exists: vi.fn(async (k: string) => (store.has(k) ? 1 : 0)),
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => void store.set(k, v)),
      del: vi.fn(async (k: string) => void store.delete(k)),
    },
  };
  const users = {
    findByEmail: vi.fn(async () => user),
    findById: vi.fn(async () => user),
    markEmailVerified: vi.fn(async () => ({ ...user, emailVerifiedAt: new Date() })),
  };
  const refreshTokens = { create: vi.fn(async () => ({})) };
  const security = { signAccessToken: vi.fn(async () => 'access') };
  const mail = { send: vi.fn(async () => {}) };
  const credits = { grantWelcome: vi.fn(async () => true) };
  const tx = {};
  const prisma = { client: { $transaction: (fn: (t: unknown) => unknown) => fn(tx) } };
  const none = {} as never;
  const service = new AuthService(
    users as never,
    refreshTokens as never,
    prisma as never,
    security as never,
    none,
    none,
    mail as never,
    redis as never,
    none,
    none,
    credits as never,
  );
  return { service, store, mail, users, refreshTokens, credits, tx };
}

describe('Bắt buộc xác minh email bằng OTP', () => {
  it('đăng nhập khi chưa xác minh: 403 EMAIL_NOT_VERIFIED, gửi mã, không cấp phiên', async () => {
    const { service, mail, refreshTokens } = await setup(null);
    await expect(service.login({ email: 'a@b.vn', password: 'pw-123456' })).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(refreshTokens.create).not.toHaveBeenCalled();
  });

  it('còn mã sống thì đăng nhập lại không gửi mã mới', async () => {
    const { service, store, mail } = await setup(null);
    store.set('otp:verify:u1', hashOtp('123456'));
    await expect(service.login({ email: 'a@b.vn', password: 'pw-123456' })).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('sai mật khẩu vẫn là 401, không lộ trạng thái xác minh', async () => {
    const { service } = await setup(null);
    await expect(
      service.login({ email: 'a@b.vn', password: 'sai-mat-khau' }),
    ).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
  });

  it('nhập đúng mã: đánh dấu đã xác minh, tặng credit và cấp phiên', async () => {
    const { service, store, users, credits, tx } = await setup(null);
    store.set('otp:verify:u1', hashOtp('123456'));
    const res = await service.verifyEmail('a@b.vn', '123456');
    expect(users.markEmailVerified).toHaveBeenCalledWith('u1', tx);
    expect(credits.grantWelcome).toHaveBeenCalledWith(tx, 'u1');
    expect(res.accessToken).toBe('access');
    expect(res.refreshToken).toEqual(expect.any(String));
    expect(store.has('otp:verify:u1')).toBe(false);
  });

  it('nhập sai mã: 400, không xác minh, không tặng credit', async () => {
    const { service, store, users, credits } = await setup(null);
    store.set('otp:verify:u1', hashOtp('123456'));
    await expect(service.verifyEmail('a@b.vn', '000000')).rejects.toMatchObject({ status: 400 });
    expect(users.markEmailVerified).not.toHaveBeenCalled();
    expect(credits.grantWelcome).not.toHaveBeenCalled();
  });

  it('tài khoản đã xác minh không dùng verify-email để lấy phiên', async () => {
    const { service } = await setup(new Date());
    await expect(service.verifyEmail('a@b.vn', '123456')).rejects.toMatchObject({ status: 400 });
  });
});
