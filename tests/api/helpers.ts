import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';

/** JSON trả về từ API thật: test hộp đen không gắn kiểu, chỉ kiểm từng trường. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export const BASE = process.env.TEST_BASE_URL || 'http://localhost:8080';
export const API = `${BASE}/api/v1`;
export const PASSWORD = 'Passw0rd!test';
/** Container Redis: lấy từ REDIS_CONTAINER, nếu không thì hỏi docker compose ở thư mục chạy test. */
function redisContainer(): string {
  if (process.env.REDIS_CONTAINER) return process.env.REDIS_CONTAINER;
  const id = execFileSync('docker', ['compose', 'ps', '-q', 'redis'], { encoding: 'utf8' })
    .split(/\r?\n/)[0]
    ?.trim();
  if (!id)
    throw new Error(
      'Không tìm thấy container redis; chạy test ở thư mục có docker-compose.yml hoặc đặt REDIS_CONTAINER.',
    );
  return id;
}

/** Chốt chặn an toàn: test ghi dữ liệu chỉ chạy trên máy cục bộ, trừ khi đặt ALLOW_REMOTE=1. */
export function assertLocal(): void {
  const host = new URL(BASE).hostname;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (!local && process.env.ALLOW_REMOTE !== '1') {
    throw new Error(
      `Từ chối chạy test ghi dữ liệu trên ${host}. Đặt ALLOW_REMOTE=1 nếu thật sự muốn.`,
    );
  }
}

export interface Res<T = Json> {
  status: number;
  body: T;
  headers: Headers;
}

export async function http<T = Json>(
  method: string,
  path: string,
  opts: {
    token?: string | null;
    body?: unknown;
    headers?: Record<string, string>;
    raw?: string;
  } = {},
): Promise<Res<T>> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  let payload: string | undefined;
  if (opts.raw !== undefined) {
    payload = opts.raw;
    headers['content-type'] ??= 'application/json';
  } else if (opts.body !== undefined) {
    payload = JSON.stringify(opts.body);
    headers['content-type'] ??= 'application/json';
  }
  const r = await fetch(`${API}${path}`, { method, headers, body: payload });
  const text = await r.text();
  let body: Json = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* giữ nguyên văn bản */
  }
  return { status: r.status, body, headers: r.headers };
}

/** Xóa bộ đếm giới hạn tần suất (rl:*) trong Redis cục bộ để các nhóm test không cản nhau. */
export function resetThrottle(): void {
  assertLocal();
  const script = "for _,k in ipairs(redis.call('keys','rl:*')) do redis.call('del',k) end return 1";
  execFileSync('docker', ['exec', redisContainer(), 'redis-cli', 'eval', script, '0'], {
    stdio: 'ignore',
  });
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
}

let seq = 0;
export const uniqueEmail = (tag = 'u') =>
  `${tag}.${Date.now().toString(36)}${(seq++).toString(36)}@apitest.local`;

/**
 * Đặt sẵn mã OTP xác minh email trong Redis (máy chủ chỉ lưu SHA-256 của mã) — test không đọc
 * được hộp thư, nên tự cấy mã đã biết rồi nhập mã đó.
 */
export function plantVerifyOtp(userId: string, code: string): void {
  assertLocal();
  const hash = createHash('sha256').update(code).digest('hex');
  execFileSync(
    'docker',
    ['exec', redisContainer(), 'redis-cli', 'set', `otp:verify:${userId}`, hash, 'EX', '900'],
    { stdio: 'ignore' },
  );
}

/** Đăng ký + xác minh email bằng OTP — đăng ký một mình không còn cấp phiên. */
export async function registerUser(tag = 'u', displayName = 'Người dùng thử'): Promise<TestUser> {
  resetThrottle();
  const email = uniqueEmail(tag);
  const r = await http('POST', '/auth/register', {
    body: { email, password: PASSWORD, displayName },
  });
  if (r.status !== 201) throw new Error(`register ${r.status} ${JSON.stringify(r.body)}`);
  const id: string = r.body.user.id;
  plantVerifyOtp(id, '424242');
  const v = await http('POST', '/auth/verify-email', { body: { email, code: '424242' } });
  if (v.status !== 200) throw new Error(`verify-email ${v.status} ${JSON.stringify(v.body)}`);
  return { id, email, password: PASSWORD, token: v.body.accessToken };
}

export async function loginAs(email: string, password: string): Promise<string> {
  resetThrottle();
  const r = await http('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 201) throw new Error(`login ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.accessToken;
}

export const adminToken = () => loginAs('admin@learn.ai', 'Admin@12345');

const PARA =
  'HTTP là giao thức tầng ứng dụng theo mô hình yêu cầu và phản hồi giữa trình duyệt và máy chủ web. ' +
  'Máy chủ trả về mã trạng thái như 200, 404 hoặc 500 cùng phần thân nội dung. ';
export const sampleText = (n = 6, salt = '') =>
  `${salt}\n\n` +
  Array.from({ length: n }, (_, i) => `Phần ${i + 1}. ${PARA.repeat(2)}`).join('\n\n');

export async function createCourse(token: string, title = 'Mạng máy tính') {
  const r = await http('POST', '/courses', {
    token,
    body: { title, description: 'Khóa học thử', language: 'vi' },
  });
  if (r.status !== 201) throw new Error(`createCourse ${r.status} ${JSON.stringify(r.body)}`);
  return r.body as { id: string; title: string };
}

export async function addTextDoc(token: string, courseId: string, salt = randomUUID()) {
  const text = sampleText(6, salt);
  const r = await http('POST', `/courses/${courseId}/documents/text`, {
    token,
    body: {
      filename: 'ghi-chu.txt',
      sourceMimeType: 'text/plain',
      sourceSizeBytes: text.length,
      method: 'TEXT',
      pages: [{ page: null, text }],
    },
  });
  if (r.status !== 201) throw new Error(`addTextDoc ${r.status} ${JSON.stringify(r.body)}`);
  return r.body as { id: string };
}

export async function waitJob(token: string, jobId: string, timeoutMs = 30_000) {
  const t0 = Date.now();
  for (;;) {
    const r = await http('GET', `/ai/jobs/${jobId}`, { token });
    if (['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(r.body?.status)) return r.body;
    if (Date.now() - t0 > timeoutMs) throw new Error(`job ${jobId} quá hạn: ${r.body?.status}`);
    await new Promise((res) => setTimeout(res, 250));
  }
}

/** Khóa học có tài liệu và bài học do LLM mock sinh ra. */
export async function courseWithLessons(token: string) {
  const course = await createCourse(token);
  await addTextDoc(token, course.id);
  const job = await http('POST', `/ai/courses/${course.id}/generate-lessons`, { token, body: {} });
  const done = await waitJob(token, job.body.id);
  if (done.status !== 'SUCCEEDED')
    throw new Error(`sinh bài học thất bại: ${JSON.stringify(done)}`);
  const lessons = await http('GET', `/courses/${course.id}/lessons`, { token });
  return { course, lessons: lessons.body.lessons as Array<{ id: string }> };
}

export async function createDeck(token: string, title = 'Bộ thẻ thử', courseId?: string) {
  const r = await http('POST', '/decks', {
    token,
    body: { title, ...(courseId ? { courseId } : {}) },
  });
  if (r.status !== 201) throw new Error(`createDeck ${r.status} ${JSON.stringify(r.body)}`);
  return r.body as { id: string };
}

export async function addCard(token: string, deckId: string, front = 'Câu hỏi', back = 'Đáp án') {
  const r = await http('POST', `/decks/${deckId}/cards`, { token, body: { front, back } });
  if (r.status !== 201) throw new Error(`addCard ${r.status} ${JSON.stringify(r.body)}`);
  return r.body as { id: string };
}

export const sha256 = (buf: Buffer | string) => createHash('sha256').update(buf).digest('hex');
export const uuid = () => randomUUID();
export const ZERO_UUID = '00000000-0000-4000-8000-000000000000';

/** Id người dùng theo email, qua API admin — cho test giao diện (trang không hiện id). */
export async function userIdOf(email: string): Promise<string> {
  const r = await http('GET', `/admin/users?q=${encodeURIComponent(email)}`, {
    token: await adminToken(),
  });
  const id = r.body.users?.find((u: Json) => u.email === email)?.id;
  if (!id) throw new Error(`không thấy user ${email}`);
  return id;
}
