import 'reflect-metadata';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const bus = vi.hoisted(() => ({
  clients: [] as Array<{ emit: (e: string, ...a: unknown[]) => boolean; unsubscribed: string[] }>,
}));
vi.mock('ioredis', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  return {
    default: class extends Emitter {
      unsubscribed: string[] = [];
      constructor() {
        super();
        bus.clients.push(this);
      }
      subscribe = async () => 1;
      unsubscribe = async (c: string) => void this.unsubscribed.push(c);
    },
  };
});
vi.mock('../application/ai.service', () => ({ AiService: class {} }));

import { AiController } from './ai.controller';
import { RedisService } from '../../../infra/services';

class FakeRes extends EventEmitter {
  out = '';
  ended = false;
  write(s: string) {
    if (this.ended) throw new Error('write after end');
    this.out += s;
  }
  end() {
    this.ended = true;
    this.emit('close');
  }
  flushHeaders() {}
}

const user = { userId: 'u1' } as never;
let redis: RedisService;
let status: string;
let ctl: AiController;
const publish = (id: string, ev: object) =>
  bus.clients.at(-1)!.emit('message', `job:${id}`, JSON.stringify({ jobId: id, ...ev }));
const open = async (id: string) => {
  const res = new FakeRes();
  await ctl.stream(user, id, res as never);
  return res;
};

beforeEach(() => {
  bus.clients.length = 0;
  redis = new RedisService();
  status = 'RUNNING';
  ctl = new AiController(
    { getJob: async () => ({ status, progress: 10, progressLabel: 'Đang đọc' }) } as never,
    redis,
  );
});

describe('stream tiến độ AI', () => {
  it('hai người xem cùng nhận; một người rời đi không ngắt người kia', async () => {
    const a = await open('j1');
    const b = await open('j1');
    publish('j1', { status: 'RUNNING', progress: 40 });
    expect(a.out).toContain('"progress":40');
    expect(b.out).toContain('"progress":40');
    a.emit('close');
    expect(bus.clients.at(-1)!.unsubscribed).toEqual([]);
    publish('j1', { status: 'RUNNING', progress: 70 });
    expect(a.out).not.toContain('"progress":70');
    expect(b.out).toContain('"progress":70');
    b.emit('close');
    expect(bus.clients.at(-1)!.unsubscribed).toEqual(['job:j1']);
  });

  it('sự kiện của job khác không lọt sang', async () => {
    const a = await open('j1');
    const b = await open('j2');
    publish('j2', { status: 'SUCCEEDED', progress: 100 });
    expect(a.out).not.toContain('SUCCEEDED');
    expect(a.ended).toBe(false);
    expect(b.ended).toBe(true);
    a.emit('close');
  });

  it('job xong trước khi kịp nghe: gửi trạng thái cuối rồi đóng', async () => {
    status = 'SUCCEEDED';
    const a = await open('j1');
    expect(a.out).toContain('SUCCEEDED');
    expect(a.ended).toBe(true);
  });
});
