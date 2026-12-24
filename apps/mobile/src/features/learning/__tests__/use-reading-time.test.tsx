import { AppState } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useReadingTime } from '../use-reading-time';

const mockFetch = jest.fn();
const mockInvalidate = jest.fn();
jest.mock('@/lib/api-client', () => ({ apiFetch: (...a: unknown[]) => mockFetch(...a) }));
jest.mock('@/lib/offline/outbox', () => ({
  queueOrSend: (_req: unknown, send: () => Promise<unknown>) => send(),
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidate }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id-1' }));
jest.mock('expo-router', () => ({
  useFocusEffect: (f: () => void) =>
    jest.requireActual<typeof import('react')>('react').useEffect(f, [f]),
}));

function Reader({ active }: { active: boolean }) {
  useReadingTime(active);
  return null;
}

let onState: (s: string) => void;
let tree: ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers({ now: 0 });
  mockFetch.mockReset().mockResolvedValue({});
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: typeof onState) => {
    onState = f;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.useRealTimers());
const open = (active = true) => act(() => void (tree = create(<Reader active={active} />)));

it('rời màn thì gửi một lượt đọc', async () => {
  open();
  jest.setSystemTime(120_000);
  await act(async () => tree.unmount());
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(mockFetch).toHaveBeenCalledWith('/api/v1/progress/readings', {
    method: 'POST',
    body: { id: 'id-1', durationMs: 120_000, readAt: '1970-01-01T00:02:00.000Z' },
  });
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ['progress'] });
});

it('app xuống nền: gửi phần đã đọc, không tính lúc ở nền', async () => {
  open();
  jest.setSystemTime(60_000);
  await act(async () => {
    onState('inactive');
    onState('background');
  });
  expect(mockFetch).toHaveBeenCalledTimes(1);
  jest.setSystemTime(600_000);
  act(() => onState('active'));
  jest.setSystemTime(630_000);
  await act(async () => tree.unmount());
  expect(mockFetch.mock.calls.map((c) => c[1].body.durationMs)).toEqual([60_000, 30_000]);
});

it('lướt qua vài giây hoặc bài chưa tải xong thì không ghi', async () => {
  open();
  jest.setSystemTime(3_000);
  await act(async () => tree.unmount());
  open(false);
  jest.setSystemTime(90_000);
  await act(async () => tree.unmount());
  expect(mockFetch).not.toHaveBeenCalled();
});
