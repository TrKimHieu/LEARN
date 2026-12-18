import { Injectable, Logger, Optional } from '@nestjs/common';
import type { EmbedFn } from '../../core/answer-match';
import { env } from '../../environment';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
/** Người học đang chờ kết quả: chậm hơn thì bỏ lớp vector, còn lớp so chuỗi. */
const TIMEOUT_MS = 4_000;

export interface EmbeddingOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
}

function defaultOptions(): EmbeddingOptions {
  const fallbackKey =
    env.LLM_PROVIDER === 'google' && env.LLM_MODE !== 'mock' ? env.LLM_API_KEY : '';
  return { apiKey: env.EMBEDDING_API_KEY || fallbackKey, model: env.EMBEDDING_MODEL };
}

/**
 * Vector câu qua Gemini `:batchEmbedContents` (REST, không thêm SDK). Không cấu hình khoá hoặc
 * gọi lỗi thì trả null: so đáp án vẫn chạy bằng lớp so chuỗi, không làm hỏng lượt ôn.
 */
@Injectable()
export class EmbeddingService {
  private readonly log = new Logger(EmbeddingService.name);
  private readonly opts: EmbeddingOptions;

  // @Optional: Nest không có provider cho interface, để trống thì dùng env.
  constructor(@Optional() opts?: EmbeddingOptions) {
    this.opts = opts ?? defaultOptions();
  }

  readonly embed: EmbedFn = async (texts) => {
    const { apiKey, model, fetchImpl = globalThis.fetch } = this.opts;
    if (!apiKey || texts.length === 0) return null;
    try {
      const res = await fetchImpl(
        `${BASE_URL}/models/${encodeURIComponent(model)}:batchEmbedContents`,
        {
          method: 'POST',
          // Khoá ở header, không ở query string: URL bị ghi vào log proxy.
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            requests: texts.map((text) => ({
              model: `models/${model}`,
              content: { parts: [{ text }] },
              taskType: 'SEMANTIC_SIMILARITY',
            })),
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (!res.ok) {
        this.log.warn(`embedding HTTP ${res.status}`);
        return null;
      }
      const body = (await res.json()) as { embeddings?: Array<{ values?: number[] }> };
      const vectors = (body.embeddings ?? []).map((e) => e.values ?? []);
      return vectors.length === texts.length && vectors.every((v) => v.length) ? vectors : null;
    } catch (e) {
      this.log.warn(`embedding lỗi: ${(e as Error).message}`);
      return null;
    }
  };
}
