import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  aIJob: { updateMany: vi.fn() },
  unit: { updateMany: vi.fn() },
  document: { updateMany: vi.fn() },
}));
vi.mock('@learn/db', () => ({ prisma: db }));

import { failInterruptedWork } from './recover';

describe('failInterruptedWork', () => {
  beforeEach(() => {
    for (const model of Object.values(db))
      model.updateMany.mockReset().mockResolvedValue({ count: 0 });
  });

  it('job RUNNING, chương GENERATING và tài liệu EXTRACTING còn sót được đánh FAILED', async () => {
    await failInterruptedWork();
    expect(db.aIJob.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'RUNNING' },
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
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
