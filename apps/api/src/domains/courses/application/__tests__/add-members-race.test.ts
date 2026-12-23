import { describe, expect, it, vi } from 'vitest';
import { SharingService } from '../sharing.service';

/**
 * Hai lượt thêm cùng lúc: cả hai đọc chưa thấy thành viên, lượt sau chỉ chèn được người chưa có.
 * Chỉ báo cho người thật sự được thêm, nếu không người nhận nhận thông báo và push hai lần.
 */
describe('SharingService.addMembers khi bấm hai lần cùng lúc', () => {
  it('chỉ báo những người vừa được chèn', async () => {
    const tx = {
      course: {
        findFirst: vi.fn(async () => ({
          id: 'c1',
          title: 'Khoá',
          owner: { displayName: 'A' },
          lessons: [],
        })),
      },
      friendship: {
        findMany: vi.fn(async () => [
          { requesterId: 'me', addresseeId: 'f1' },
          { requesterId: 'me', addresseeId: 'f2' },
        ]),
      },
      courseMember: {
        findMany: vi.fn(async () => []),
        // Lượt song song đã chèn f1 trước: skipDuplicates bỏ qua f1.
        createManyAndReturn: vi.fn(async () => [{ userId: 'f2' }]),
        createMany: vi.fn(async () => ({ count: 1 })),
      },
    };
    const notifications = {
      notify: vi.fn(async (_tx: unknown, ids: string[]) => ids.map((id) => `n-${id}`)),
      enqueuePush: vi.fn(async () => undefined),
    };
    const prisma = {
      client: { ...tx, $transaction: (fn: (t: unknown) => unknown) => fn(tx) },
    };
    const filter = { flagged: vi.fn(async () => false) };
    const svc = new SharingService(prisma as never, notifications as never, filter as never);
    const res = await svc.addMembers('me', 'c1', ['f1', 'f2']);
    expect(notifications.notify.mock.calls[0]![1]).toEqual(['f2']);
    expect(res.added).toBe(1);
  });
});
