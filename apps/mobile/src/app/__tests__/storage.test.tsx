import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import StorageScreen from '../storage';

const mockRemove = jest.fn();
const mockConfirm = jest.fn(async () => true);
let mockDownloads: unknown[] = [];
jest.mock('@/features/offline/downloads-api', () => ({
  useDownloads: () => ({ data: mockDownloads }),
  useRemoveDownload: () => ({ mutate: mockRemove, isPending: false }),
}));
jest.mock('@/features/documents/source-files-api', () => ({
  useLocalSources: () => ({ data: [], isLoading: false, error: null, refetch: jest.fn() }),
  useDeleteSource: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}));
jest.mock('@/lib/dialog', () => ({ confirmAction: () => mockConfirm() }));
jest.mock('@/lib/source-files', () => ({ totalBytes: () => 0 }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({ usePalette: () => jest.requireActual('@/theme/tokens').light }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<StorageScreen />);
  });
  return r;
};
const texts = (r: ReactTestRenderer) =>
  r.root.findAll((n) => typeof n.props.children === 'string').map((n) => n.props.children as string);
beforeEach(() => jest.clearAllMocks());

it('liệt kê khoá đã tải và xoá được', async () => {
  mockDownloads = [{ courseId: 'c1', title: 'Sinh học', bytes: 2048 }];
  const r = render();
  expect(texts(r)).toContain('Sinh học');
  await act(async () =>
    r.root
      .find((n) => n.props.accessibilityLabel === 'Xoá bản tải Sinh học' && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
  expect(mockRemove).toHaveBeenCalledWith('c1');
});

it('chưa có gì: màn trống', () => {
  mockDownloads = [];
  expect(texts(render())).toContain('Chưa có gì trên máy');
});
