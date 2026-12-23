import { describe, it, expect, vi } from 'vitest';
import { ContentFilterService } from '../content-filter.service';

const reply = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('ContentFilterService', () => {
  it('chặn khi có đoạn bị gắn cờ; không khoá hoặc API lỗi thì cho qua', async () => {
    const bad = reply(200, { results: [{ flagged: false }, { flagged: true }] });
    expect(await new ContentFilterService({ apiKey: 'k', fetchImpl: bad }).flagged('x')).toBe(true);
    expect(await new ContentFilterService({ apiKey: '', fetchImpl: bad }).flagged('x')).toBe(false);
    const down = reply(500, {});
    expect(await new ContentFilterService({ apiKey: 'k', fetchImpl: down }).flagged('x')).toBe(
      false,
    );
  });
});
