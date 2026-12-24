import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import {
  useAcceptDrafts,
  useActiveFlashcardJob,
  useDrafts,
  useFlashcardJob,
  useGenerateFlashcards,
} from '../flashcards-api';

const mockFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockFetch(...a),
}));
jest.mock('@/features/ai/ai-consent', () => ({ useAiConsent: () => async () => undefined }));

let r: ReactTestRenderer;
let qc: QueryClient;
let status = 'RUNNING';
let seen: { active?: string | null; drafts?: number } = {};
let generate: ReturnType<typeof useGenerateFlashcards>;
let accept: ReturnType<typeof useAcceptDrafts>;
/** Đúng cảnh thật: tab Thẻ vẫn mở bên dưới, màn sinh thẻ đã đóng. */
function DecksTab() {
  const active = useActiveFlashcardJob();
  useFlashcardJob(active);
  const drafts = useDrafts().data?.drafts.length;
  const gen = useGenerateFlashcards('c1');
  const acc = useAcceptDrafts();
  useEffect(() => {
    seen = { active, drafts };
    generate = gen;
    accept = acc;
  });
  return null;
}
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  status = 'RUNNING';
  mockFetch.mockImplementation(async (path: string) => {
    if (path.endsWith('/generate-flashcards')) return { id: 'j1', status: 'QUEUED' };
    if (path.includes('/ai/jobs/')) return { id: 'j1', status };
    if (path.includes('/drafts/accept')) return { deckId: 'k9', accepted: 1 };
    if (path.includes('/drafts'))
      return { drafts: status === 'SUCCEEDED' ? [{ id: 'd1' }, { id: 'd2' }] : [] };
    return {};
  });
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  await act(async () => {
    r = create(
      <QueryClientProvider client={qc}>
        <DecksTab />
      </QueryClientProvider>,
    );
  });
  await wait(0);
});
afterEach(() => {
  act(() => r.unmount());
  qc.clear();
  jest.useRealTimers();
});

it('rời màn khi đang tạo: vẫn theo dõi, xong là thẻ hiện ra ngay', async () => {
  await act(async () => void (await generate.mutateAsync({ lessonId: 'l1', count: 5 })));
  await wait(0);
  expect(seen).toEqual({ active: 'j1', drafts: 0 });
  status = 'SUCCEEDED';
  await wait(3000);
  expect(seen).toEqual({ active: null, drafts: 2 });
});

it('hỏi tiến độ lỗi một lần thì vẫn hỏi lại', async () => {
  mockFetch.mockImplementationOnce(async () => ({ id: 'j1', status: 'QUEUED' }));
  const ok = mockFetch.getMockImplementation()!;
  await act(async () => void (await generate.mutateAsync({ lessonId: 'l1', count: 5 })));
  mockFetch.mockImplementation(async (path: string) => {
    if (path.includes('/ai/jobs/')) throw new Error('mạng');
    return ok(path);
  });
  await wait(1500);
  mockFetch.mockImplementation(ok);
  status = 'SUCCEEDED';
  await wait(10_000);
  expect(seen.drafts).toBe(2);
});

it('hơn 100 thẻ nháp: chia lượt theo giới hạn của máy chủ, cùng vào một bộ', async () => {
  const draftIds = Array.from({ length: 130 }, (_, i) => `d${i}`);
  await act(async () => void (await accept.mutateAsync({ draftIds, newDeckTitle: 'A' })));
  const bodies = mockFetch.mock.calls
    .filter(([path]) => String(path).endsWith('/accept'))
    .map(([, o]) => (o as { body: unknown }).body);
  expect(bodies).toEqual([
    { draftIds: draftIds.slice(0, 100), newDeckTitle: 'A' },
    { draftIds: draftIds.slice(100), deckId: 'k9' },
  ]);
});

it('mở lại app khi máy chủ còn đang tạo: theo dõi tiếp, bỏ qua job tạo bài', async () => {
  const base = mockFetch.getMockImplementation()!;
  mockFetch.mockImplementation(async (path: string) =>
    path === '/api/v1/ai/jobs'
      ? {
          jobs: [
            { id: 'bai', type: 'GENERATE_LESSONS', status: 'RUNNING' },
            { id: 'cu', type: 'GENERATE_FLASHCARDS', status: 'SUCCEEDED' },
            { id: 'j7', type: 'GENERATE_FLASHCARDS', status: 'RUNNING' },
          ],
        }
      : base(path),
  );
  await act(async () => void (await qc.invalidateQueries({ queryKey: ['ai'] })));
  await wait(0);
  expect(seen.active).toBe('j7');
});
