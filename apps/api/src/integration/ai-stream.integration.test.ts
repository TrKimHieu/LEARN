import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@learn/db';
import Redis from 'ioredis';
import { registerVerified, requireSandbox } from './safety';

/** Stream tiến độ AI qua HTTP và Redis thật: hai máy cùng xem một job. */
const API_URL = requireSandbox();
const email = `ai-stream-${Date.now()}@learn.ai`;
const redis = new Redis(process.env.REDIS_URL!);
let token = '';
let jobId = '';

async function openStream() {
  const abort = new AbortController();
  const res = await fetch(`${API_URL}/api/v1/ai/jobs/${jobId}/stream`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: abort.signal,
  });
  expect(res.headers.get('content-type')).toContain('text/event-stream');
  let text = '';
  let ended = false;
  void (async () => {
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) text += r.value;
    ended = true;
  })().catch(() => undefined);
  const until = async (part: string) => {
    for (let i = 0; i < 100 && !text.includes(part); i++)
      await new Promise((r) => setTimeout(r, 50));
    expect(text).toContain(part);
  };
  return { until, abort: () => abort.abort(), ended: () => ended };
}
const publish = (progress: number, status = 'RUNNING') =>
  redis.publish(`job:${jobId}`, JSON.stringify({ jobId, status, progress }));

beforeAll(async () => {
  const keys = await redis.keys('rl:*');
  if (keys.length) await redis.del(...keys);
  const res = await registerVerified(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StreamTest@12345', displayName: 'Stream' }),
  });
  token = ((await res.json()) as { accessToken: string }).accessToken;
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  jobId = (
    await prisma.aIJob.create({
      data: {
        requestedById: user.id,
        type: 'GENERATE_FLASHCARDS',
        status: 'RUNNING',
        progress: 10,
        idempotencyKey: `stream:${Date.now()}`,
        inputParams: {},
      },
    })
  ).id;
});

afterAll(async () => {
  await prisma.aIJob.deleteMany({ where: { id: jobId } });
  await prisma.user.deleteMany({ where: { email } });
  await redis.quit();
});

describe('GET /ai/jobs/:id/stream', () => {
  it('hai máy cùng thấy cập nhật; một máy thoát, máy kia vẫn nhận tới lúc xong', async () => {
    const a = await openStream();
    const b = await openStream();
    await a.until('"progress":10');
    await b.until('"progress":10');
    await publish(41);
    await a.until('"progress":41');
    await b.until('"progress":41');
    a.abort();
    await new Promise((r) => setTimeout(r, 200));
    await publish(72);
    await b.until('"progress":72');
    await publish(100, 'SUCCEEDED');
    await b.until('SUCCEEDED');
    for (let i = 0; i < 40 && !b.ended(); i++) await new Promise((r) => setTimeout(r, 50));
    expect(b.ended()).toBe(true);
  });
});
