import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  unit: { updateMany: vi.fn() },
  document: { updateMany: vi.fn() },
}));
const failJobAndRefund = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@learn/db', () => ({
  prisma: { ...db, aIJob: { findMany: vi.fn(async () => [{ id: 'j1' }, { id: 'j2' }]) } },
}));
vi.mock('./fail-job', () => ({ failJobAndRefund }));

import { failInterruptedWork } from './recover';

describe('failInterruptedWork', () => {
  beforeEach(() => {
    for (const model of Object.values(db))
      model.updateMany.mockReset().mockResolvedValue({ count: 0 });
  });

  it('job RUNNING (kèm hoàn credit), chương GENERATING và tài liệu EXTRACTING còn sót được đánh FAILED', async () => {
    await failInterruptedWork();
    expect(failJobAndRefund.mock.calls.map((c: unknown[]) => c[0])).toEqual(['j1', 'j2']);
    expect(db.unit.updateMany).toHaveBeenCalledWith({
      where: { status: 'GENERATING' },
      data: { status: 'FAILED' },
    });
    expect(db.document.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'EXTRACTING' },
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
  });
});
