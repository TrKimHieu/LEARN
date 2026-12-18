import { describe, expect, it, vi } from 'vitest';
import { EmbeddingService } from '../embedding.service';

const ok = (values: number[][]) =>
  new Response(JSON.stringify({ embeddings: values.map((v) => ({ values: v })) }), { status: 200 });

describe('EmbeddingService', () => {
  it('gọi batchEmbedContents, khoá ở header, trả vector theo thứ tự', async () => {
    const fetchImpl = vi.fn(async () =>
      ok([
        [1, 0],
        [0, 1],
      ]),
    );
    const svc = new EmbeddingService({ apiKey: 'k', model: 'm', fetchImpl });
    expect(await svc.embed(['a', 'b'])).toEqual([
      [1, 0],
      [0, 1],
    ]);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/models/m:batchEmbedContents');
    expect(url).not.toContain('k');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    expect(JSON.parse(init.body as string).requests[0]).toMatchObject({
      model: 'models/m',
      taskType: 'SEMANTIC_SIMILARITY',
      content: { parts: [{ text: 'a' }] },
    });
  });
  it('chưa có khoá thì trả null, không gọi mạng', async () => {
    const fetchImpl = vi.fn();
    expect(
      await new EmbeddingService({ apiKey: '', model: 'm', fetchImpl }).embed(['a']),
    ).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('API lỗi hoặc mạng lỗi thì trả null thay vì ném', async () => {
    const bad = new EmbeddingService({
      apiKey: 'k',
      model: 'm',
      fetchImpl: async () => new Response('{}', { status: 429 }),
    });
    expect(await bad.embed(['a'])).toBeNull();
    const down = new EmbeddingService({
      apiKey: 'k',
      model: 'm',
      fetchImpl: async () => {
        throw new Error('ECONNRESET');
      },
    });
    expect(await down.embed(['a'])).toBeNull();
  });
});
