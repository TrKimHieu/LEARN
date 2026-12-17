import { describe, it, expect, vi } from 'vitest';
import { AuthService } from '../auth.service';

type Stored = {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedAt: Date | null;
};

function setup(stored: Stored, familyActive = true) {
  const user = {
    id: 'u1',
    email: 'a@b.vn',
    role: 'LEARNER',
    displayName: 'A',
    emailVerifiedAt: new Date(),
    createdAt: new Date(),
  };
  const refreshTokens = {
    findByHash: vi.fn(async () => stored),
    familyActive: vi.fn(async () => familyActive),
    revokeFamily: vi.fn(async () => ({})),
    markReplaced: vi.fn(async () => ({})),
    create: vi.fn(async () => ({})),
  };
  const prisma = { client: { $transaction: async (fn: (tx: unknown) => Promise<void>) => fn({}) } };
  const none = {} as never;
  const service = new AuthService(
    { findById: vi.fn(async () => user) } as never,
    refreshTokens as never,
    none,
    none,
    prisma as never,
    { signAccessToken: vi.fn(async () => 'access') } as never,
    none,
    none,
    none,
    none,
    none,
    none,
  );
  return { service, refreshTokens };
}

const base = (over: Partial<Stored>): Stored => ({
  id: 't1',
  userId: 'u1',
  familyId: 'f1',
  expiresAt: new Date(Date.now() + 86_400_000),
  revokedAt: null,
  replacedAt: null,
  ...over,
});

describe('Ân hạn 60 giây cho refresh token vừa xoay vòng', () => {
  it('token sống: xoay vòng, đánh dấu replaced', async () => {
    const { service, refreshTokens } = setup(base({}));
    const res = await service.refresh('raw');
    expect(res.refreshToken).toBeTruthy();
    expect(refreshTokens.markReplaced).toHaveBeenCalledWith('t1', expect.anything());
  });

  it('gửi lại token vừa thay 10s trước: cấp token mới, không thu hồi family', async () => {
    const at = new Date(Date.now() - 10_000);
    const { service, refreshTokens } = setup(base({ revokedAt: at, replacedAt: at }));
    await expect(service.refresh('raw')).resolves.toMatchObject({ accessToken: 'access' });
    expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    expect(refreshTokens.markReplaced).not.toHaveBeenCalled();
    expect(refreshTokens.create).toHaveBeenCalled();
  });

  it('quá 60s: coi là tái sử dụng, thu hồi cả family', async () => {
    const at = new Date(Date.now() - 61_000);
    const { service, refreshTokens } = setup(base({ revokedAt: at, replacedAt: at }));
    await expect(service.refresh('raw')).rejects.toMatchObject({ status: 401 });
    expect(refreshTokens.revokeFamily).toHaveBeenCalledWith('f1');
  });

  it('đã đăng xuất (family không còn token sống): từ chối dù trong 60s', async () => {
    const at = new Date(Date.now() - 5_000);
    const { service, refreshTokens } = setup(base({ revokedAt: at, replacedAt: at }), false);
    await expect(service.refresh('raw')).rejects.toMatchObject({ status: 401 });
    expect(refreshTokens.create).not.toHaveBeenCalled();
  });

  it('thu hồi vì lý do khác (không có replacedAt): từ chối', async () => {
    const { service, refreshTokens } = setup(base({ revokedAt: new Date() }));
    await expect(service.refresh('raw')).rejects.toMatchObject({ status: 401 });
    expect(refreshTokens.revokeFamily).toHaveBeenCalled();
  });
});
