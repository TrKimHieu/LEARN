import { describe, expect, it, vi } from 'vitest';
import { FlashcardsService } from '../flashcards.service';

function setup(card: { back: string } | null, vectors: number[][] | null = null) {
  const embed = vi.fn(async () => vectors);
  const svc = new FlashcardsService(
    { findCard: async () => card } as never,
    {} as never,
    {} as never,
    { embed } as never,
  );
  return { svc, embed };
}

describe('FlashcardsService.checkAnswer', () => {
  it('khớp mặt sau sau chuẩn hoá: match, không gọi embedding', async () => {
    const { svc, embed } = setup({ back: 'Quang hợp' });
    expect(await svc.checkAnswer('u', 'c', { text: 'quang hop' })).toEqual({
      verdict: 'match',
      similarity: 1,
    });
    expect(embed).not.toHaveBeenCalled();
  });
  it('khác chữ nhưng gần nghĩa: close theo vector', async () => {
    const { svc } = setup({ back: 'Quang hợp' }, [
      [1, 0],
      [0.7, 0.71],
    ]);
    expect((await svc.checkAnswer('u', 'c', { text: 'cây tạo chất từ ánh sáng' })).verdict).toBe(
      'close',
    );
  });
  it('thẻ không phải của mình: 404', async () => {
    const { svc } = setup(null);
    await expect(svc.checkAnswer('u', 'c', { text: 'x' })).rejects.toMatchObject({ status: 404 });
  });
});
