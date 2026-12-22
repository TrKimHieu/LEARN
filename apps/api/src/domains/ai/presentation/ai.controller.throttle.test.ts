import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../application/ai.service', () => ({ AiService: class {} }));
vi.mock('../../../infra/services', () => ({ RedisService: class {} }));

import { AiController } from './ai.controller';
import { RateLimitGuard, THROTTLE_KEY } from '../../../core/security';

describe('AiController', () => {
  it.each(['generateLessons', 'generateUnit', 'generateFlashcards'] as const)(
    '%s tốn tiền LLM nên phải có rate limit, chạy sau AuthGuard',
    (name) => {
      const handler = AiController.prototype[name];
      expect(Reflect.getMetadata(THROTTLE_KEY, handler)).toEqual({ limit: 10, ttlSeconds: 60 });
      const guards = Reflect.getMetadata('__guards__', handler) as unknown[];
      expect(guards.at(-1)).toBe(RateLimitGuard);
    },
  );
});
