import { describe, expect, it, vi } from 'vitest';
import { LessonsService } from '../lessons.service';

function setup(prefetch: () => Promise<void>) {
  const courses = { findReadable: vi.fn(async () => ({ id: 'c1' })) };
  const lessons = {
    findInCourse: vi.fn(async () => ({
      id: 'l1',
      unitId: 'u1',
      title: 'Bài',
      summary: null,
      contentMd: '',
      estimatedMinutes: 3,
      orderIndex: 0,
      status: 'READY',
      sourceChunkIds: [],
      confidence: null,
      editedByUserAt: null,
    })),
  };
  const progress = { findUnique: vi.fn(async () => null) };
  const ai = { prefetchNextUnit: vi.fn(prefetch) };
  const svc = new LessonsService(
    {} as never,
    courses as never,
    lessons as never,
    progress as never,
    {} as never,
    ai as never,
  );
  return { svc, ai };
}

describe('LessonsService.getLessonRead sinh ngầm chương kế tiếp', () => {
  it('mở bài thì gọi prefetchNextUnit với chương của bài', async () => {
    const { svc, ai } = setup(async () => undefined);
    await svc.getLessonRead('me', 'c1', 'l1');
    expect(ai.prefetchNextUnit).toHaveBeenCalledWith('u1');
  });

  it('sinh ngầm lỗi không làm hỏng việc mở bài', async () => {
    const { svc } = setup(async () => {
      throw new Error('redis down');
    });
    await expect(svc.getLessonRead('me', 'c1', 'l1')).resolves.toMatchObject({ id: 'l1' });
  });
});
