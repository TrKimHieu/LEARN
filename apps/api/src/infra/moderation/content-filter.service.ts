import { Injectable, Logger, Optional } from '@nestjs/common';
import { env } from '../../environment';

const URL = 'https://api.openai.com/v1/moderations';
const TIMEOUT_MS = 5_000;
const CHUNK = 20_000;

export interface ContentFilterOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
}

function defaultOptions(): ContentFilterOptions {
  const live = env.LLM_PROVIDER === 'openai' && env.LLM_MODE !== 'mock';
  return { apiKey: live ? env.LLM_API_KEY : '' };
}

/**
 * Lọc nội dung phản cảm trước khi chia sẻ (Apple 1.2) qua OpenAI Moderation (miễn phí).
 * shortcut: không có khoá hoặc gọi lỗi thì cho qua (còn báo cáo + gỡ của admin), và chỉ soát lúc
 * chia sẻ, không soát lại khi sửa bài sau đó. Cần chặt hơn thì soát cả lúc lưu bài.
 */
@Injectable()
export class ContentFilterService {
  private readonly log = new Logger(ContentFilterService.name);
  private readonly opts: ContentFilterOptions;

  // @Optional: Nest không có provider cho interface, để trống thì dùng env.
  constructor(@Optional() opts?: ContentFilterOptions) {
    this.opts = opts ?? defaultOptions();
  }

  async flagged(text: string): Promise<boolean> {
    const { apiKey, fetchImpl = globalThis.fetch } = this.opts;
    if (!apiKey || !text.trim()) return false;
    const input: string[] = [];
    for (let i = 0; i < text.length; i += CHUNK) input.push(text.slice(i, i + CHUNK));
    try {
      const res = await fetchImpl(URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: 'omni-moderation-latest', input }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        this.log.warn(`moderation HTTP ${res.status}`);
        return false;
      }
      const body = (await res.json()) as { results?: Array<{ flagged?: boolean }> };
      return (body.results ?? []).some((r) => r.flagged === true);
    } catch (e) {
      this.log.warn(`moderation lỗi: ${(e as Error).message}`);
      return false;
    }
  }
}
