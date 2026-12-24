import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { memoryKv, type KvStore } from '@/lib/db/stores';
import { CourseDownloadButton } from '../course-download-button';

/** Nút tải khoá: chưa tải → đang tải (có %) → đã tải; lỗi thì báo và bấm lại được. */

let mockKv: KvStore | null;
jest.mock('../offline-provider', () => ({ useOffline: () => ({ kv: mockKv }) }));
const mockDownload = jest.fn();
jest.mock('@/lib/offline/course-download', () => ({
  ...jest.requireActual('@/lib/offline/course-download'),
  downloadCourse: (...a: unknown[]) => mockDownload(...a),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const mockConfirm = jest.fn();
jest.mock('@/lib/dialog', () => ({ confirmAction: () => mockConfirm() }));

let tree: ReactTestRenderer;
let qc: QueryClient;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const labels = () =>
  tree.root
    .findAll(
      (n) =>
        typeof n.type === 'string' &&
        /tải/i.test(n.props.accessibilityLabel ?? n.props['aria-label'] ?? ''),
    )
    .map((n) => (n.props.accessibilityLabel ?? n.props['aria-label']) as string);
const text = () => JSON.stringify(tree.toJSON());
const press = (label: string) =>
  act(async () =>
    tree.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
const render = async () => {
  await act(async () => {
    tree = create(
      <QueryClientProvider client={qc}>
        <CourseDownloadButton courseId="c1" />
      </QueryClientProvider>,
    );
  });
  await settle();
};

beforeEach(() => {
  mockDownload.mockReset();
  mockKv = memoryKv();
  qc = new QueryClient();
});
afterEach(() => qc.clear());

it('bấm tải: vòng tiến độ, xong thì chỉ đổi icon, không hiện dòng thông báo', async () => {
  let finish!: () => void;
  mockDownload.mockImplementation(
    async (_qc, kv: KvStore, _id, o: { onProgress: (v: number) => void }) => {
      o.onProgress(0.4);
      await new Promise<void>((r) => (finish = r));
      await kv.set(
        'offline-courses',
        JSON.stringify([{ courseId: 'c1', title: 'Sinh học', bytes: 1, savedAt: 1, hash: '' }]),
      );
    },
  );
  await render();
  await press('Tải về máy');
  await settle();
  expect(labels()).toContain('Đang tải 40%');
  await act(async () => finish());
  await settle();
  expect(labels()).toContain('Đã tải về máy. Xoá bản tải');
  expect(text()).not.toMatch(/>Đã tải|"Đã tải về máy"/);
});

it('lỗi: báo và bấm lại được', async () => {
  mockDownload.mockRejectedValue(new Error('x'));
  await render();
  await press('Tải về máy');
  await settle();
  expect(text()).toContain('Không tải được khoá học');
  await press('Tải về máy');
  expect(mockDownload).toHaveBeenCalledTimes(2);
});

it('máy không có kho lưu (web): không hiện nút', async () => {
  mockKv = null;
  await render();
  expect(labels()).toEqual([]);
});

it('đã tải: bấm icon thì hỏi rồi mới xoá', async () => {
  await mockKv!.set(
    'offline-courses',
    JSON.stringify([{ courseId: 'c1', title: 'Sinh học', bytes: 1, savedAt: 1, hash: '' }]),
  );
  mockConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await render();
  await press('Đã tải về máy. Xoá bản tải');
  await settle();
  expect(labels()).toContain('Đã tải về máy. Xoá bản tải');
  await press('Đã tải về máy. Xoá bản tải');
  await settle();
  expect(labels()).toContain('Tải về máy');
});

it('xoá bản tải hỏng: báo ra, không im lặng', async () => {
  await mockKv!.set(
    'offline-courses',
    JSON.stringify([{ courseId: 'c1', title: 'Sinh học', bytes: 1, savedAt: 1, hash: '' }]),
  );
  await render();
  mockConfirm.mockResolvedValueOnce(true);
  mockKv!.set = () => Promise.reject(new Error('đầy'));
  await press('Đã tải về máy. Xoá bản tải');
  await settle();
  expect(text()).toContain('Không xoá được bản tải');
});
