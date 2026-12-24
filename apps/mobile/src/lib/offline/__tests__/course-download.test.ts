import { onlineManager, QueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@/lib/api-client';
import { memoryKv } from '@/lib/db/stores';
import {
  downloadCourse,
  listDownloads,
  refreshDownloads,
  removeDownload,
  restoreDownloads,
} from '../course-download';

/** TẢI KHOÁ HỌC VỀ MÁY (OFF-10): tải đủ, mở lại khi tắt app và mất mạng, tự làm mới, xoá sạch. */

const mockApi = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (path: string) => mockApi(path),
}));

const DAY = 86_400_000;
const lesson = (id: string, exerciseCount: number) => ({ id, title: id, exerciseCount });
const RESPONSES: Record<string, unknown> = {
  '/api/v1/courses/c1': { id: 'c1', title: 'Sinh học' },
  '/api/v1/courses/c1/lessons': { lessons: [lesson('l1', 2), lesson('l2', 0)] },
  '/api/v1/courses/c1/path': { courseId: 'c1', units: [] },
  '/api/v1/courses/c1/concepts': { concepts: [] },
  '/api/v1/courses/c1/answer-keys': { keys: [{ questionId: 'q1' }] },
  '/api/v1/courses/c1/lessons/l1': { id: 'l1', contentMd: 'Tế bào' },
  '/api/v1/courses/c1/lessons/l2': { id: 'l2', contentMd: 'Mô' },
  '/api/v1/courses/c1/lessons/l1/sources': { sources: [{ chunkId: 'k1' }] },
  '/api/v1/courses/c1/lessons/l2/sources': { sources: [] },
  '/api/v1/lessons/l1/exercise': { id: 'e1', exercises: [{ id: 'e1' }, { id: 'e2' }] },
  '/api/v1/lessons/l1/exercise?exerciseId=e2': { id: 'e2', exercises: [{ id: 'e1' }, { id: 'e2' }] },
};
const clients: QueryClient[] = [];
const client = () => {
  const c = new QueryClient();
  clients.push(c);
  return c;
};

beforeEach(() => {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path in RESPONSES) return RESPONSES[path];
    throw new ApiClientError(404, 'NOT_FOUND', path);
  });
});
afterEach(() => {
  onlineManager.setOnline(true);
  clients.splice(0).forEach((c) => c.clear());
});

it('tải đủ khoá, bài học, mọi bài tập và đáp án; mở lại bằng client mới không gọi mạng', async () => {
  const kv = memoryKv();
  const progress: number[] = [];
  await downloadCourse(client(), kv, 'c1', { onProgress: (v) => progress.push(v) });
  expect(progress.at(-1)).toBe(1);
  expect(await listDownloads(kv)).toEqual([
    expect.objectContaining({ courseId: 'c1', title: 'Sinh học', bytes: expect.any(Number) }),
  ]);

  mockApi.mockClear();
  const reopened = client();
  await restoreDownloads(reopened, kv);
  const cached = (key: unknown[]) => reopened.getQueryData(key);
  expect(cached(['courses', 'c1'])).toEqual({ id: 'c1', title: 'Sinh học' });
  expect(cached(['courses', 'c1', 'path'])).toBeDefined();
  expect(cached(['courses', 'c1', 'concepts'])).toBeDefined();
  expect(cached(['courses', 'c1', 'lessons'])).toBeDefined();
  expect(cached(['courses', 'c1', 'lessons', 'l2'])).toEqual({ id: 'l2', contentMd: 'Mô' });
  expect(cached(['courses', 'c1', 'lessons', 'l1', 'sources'])).toEqual({
    sources: [{ chunkId: 'k1' }],
  });
  expect(cached(['lessons', 'l1', 'exercise', 'first'])).toMatchObject({ id: 'e1' });
  expect(cached(['lessons', 'l1', 'exercise', 'e1'])).toMatchObject({ id: 'e1' });
  expect(cached(['lessons', 'l1', 'exercise', 'e2'])).toMatchObject({ id: 'e2' });
  expect(cached(['courses', 'c1', 'answer-keys'])).toEqual({ keys: [{ questionId: 'q1' }] });
  expect(mockApi).not.toHaveBeenCalled();
});

it('dữ liệu trên máy mới hơn bản tải thì giữ', async () => {
  const kv = memoryKv();
  await downloadCourse(client(), kv, 'c1');
  const reopened = client();
  reopened.setQueryData(['courses', 'c1'], { id: 'c1', title: 'Tên mới' }, { updatedAt: Date.now() + 1000 });
  await restoreDownloads(reopened, kv);
  expect(reopened.getQueryData(['courses', 'c1'])).toMatchObject({ title: 'Tên mới' });
});

it('đứt mạng giữa chừng: báo lỗi, không ghi là đã tải', async () => {
  const kv = memoryKv();
  mockApi.mockImplementation(async (path: string) => {
    if (path.endsWith('/lessons/l2')) throw new ApiClientError(0, 'NETWORK', 'Mất mạng');
    return RESPONSES[path];
  });
  await expect(downloadCourse(client(), kv, 'c1')).rejects.toThrow('Mất mạng');
  expect(await listDownloads(kv)).toEqual([]);
});

it('bấm tải lúc offline thì lỗi ngay, không treo', async () => {
  onlineManager.setOnline(false);
  mockApi.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'Mất mạng'));
  await expect(downloadCourse(client(), memoryKv(), 'c1')).rejects.toThrow('Mất mạng');
});

it('tự làm mới bản cũ hơn một ngày; bản còn mới thì thôi', async () => {
  const kv = memoryKv();
  await downloadCourse(client(), kv, 'c1');
  mockApi.mockClear();
  await refreshDownloads(client(), kv);
  expect(mockApi).not.toHaveBeenCalled();
  await refreshDownloads(client(), kv, Date.now() + DAY + 1);
  expect(mockApi).toHaveBeenCalledWith('/api/v1/courses/c1');
});

it('khoá bị xoá trên máy chủ thì gỡ bản tải; lỗi mạng thì giữ', async () => {
  const kv = memoryKv();
  await downloadCourse(client(), kv, 'c1');
  mockApi.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'x'));
  await refreshDownloads(client(), kv, Date.now() + 2 * DAY);
  expect(await listDownloads(kv)).toHaveLength(1);
  mockApi.mockRejectedValue(new ApiClientError(404, 'NOT_FOUND', 'x'));
  await refreshDownloads(client(), kv, Date.now() + 2 * DAY);
  expect(await listDownloads(kv)).toEqual([]);
});

it('xoá bản tải: mất khỏi danh sách và không khôi phục lại', async () => {
  const kv = memoryKv();
  const qc = client();
  await downloadCourse(qc, kv, 'c1');
  await removeDownload(qc, kv, 'c1');
  expect(await listDownloads(kv)).toEqual([]);
  expect(qc.getQueryData(['courses', 'c1', 'answer-keys'])).toBeUndefined();
  const reopened = client();
  await restoreDownloads(reopened, kv);
  expect(reopened.getQueryData(['courses', 'c1'])).toBeUndefined();
});

it('hai khoá tải cùng lúc không ghi đè danh sách của nhau', async () => {
  const kv = memoryKv();
  mockApi.mockImplementation(async (path: string) => RESPONSES[path.replace('c2', 'c1')]);
  const qc = client();
  await Promise.all([downloadCourse(qc, kv, 'c1'), downloadCourse(qc, kv, 'c2')]);
  expect((await listDownloads(kv)).map((d) => d.courseId).sort()).toEqual(['c1', 'c2']);
});

it('đổi tài khoản khi đang đọc bản tải: không đổ dữ liệu vào phiên mới', async () => {
  const kv = memoryKv();
  await downloadCourse(client(), kv, 'c1');
  const other = client();
  await restoreDownloads(other, kv, () => false);
  expect(other.getQueryData(['courses', 'c1'])).toBeUndefined();
});
