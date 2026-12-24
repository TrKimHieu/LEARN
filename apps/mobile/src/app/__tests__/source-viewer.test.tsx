import { ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import SourceViewerScreen from '../source-viewer';

const mockBack = jest.fn();
const mockPopup = jest.fn((_: { id?: string; title: string }) => null);
let mockLocal: object[] = [];
jest.mock('expo-router', () => ({
  router: { back: () => mockBack() },
  useLocalSearchParams: () => ({ courseId: 'c', lessonId: 'l', chunkId: 'k' }),
}));
jest.mock('expo-file-system', () => ({
  File: jest.fn(() => ({ base64: () => Promise.reject(new Error('hỏng')) })),
}));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('@/features/import/extract/pdfjs-source.generated', () => ({
  PDFJS_LIB_SOURCE: '',
  PDFJS_WORKER_SOURCE: '',
}));
jest.mock('@/features/documents/source-files-api', () => ({
  useLocalSources: () => ({ data: mockLocal, isLoading: false }),
  useReattachSource: () => ({ mutate: jest.fn(), isPending: false, isError: false }),
}));
jest.mock('@/features/learning/learning-api', () => ({
  useLessonSources: () => ({
    data: { sources: [{ chunkId: 'k', documentId: 'd', filename: 'a.pdf', excerpt: 'x' }] },
  }),
}));
jest.mock('@/features/learning/components/lesson-sources', () => ({
  SourceCard: () => 'ĐOẠN TRÍCH',
}));
jest.mock('@/components/once-popup', () => ({
  OncePopup: (p: { id?: string; title: string }) => mockPopup(p),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

function render(): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<SourceViewerScreen />);
  });
  return r;
}
beforeEach(() => mockPopup.mockClear());

it('máy không có tệp gốc: báo bằng popup, màn không còn dòng giải thích', () => {
  mockLocal = [];
  const r = render();
  expect(mockPopup).toHaveBeenCalledWith(expect.objectContaining({ id: 'source-excerpt-only' }));
  expect(JSON.stringify(r.toJSON())).not.toContain('Tệp gốc chỉ có');
});

it('tệp gốc đã mất: popup riêng, vẫn còn nút Gắn lại tệp', () => {
  mockLocal = [{ documentId: 'd', status: 'missing', mime: 'application/pdf', uri: 'x' }];
  const r = render();
  expect(mockPopup).toHaveBeenCalledWith(expect.objectContaining({ id: 'source-missing' }));
  expect(JSON.stringify(r.toJSON())).toContain('Gắn lại tệp');
});

it('nút Quay lại bài học nằm cố định dưới cùng, ngoài phần cuộn', () => {
  mockLocal = [];
  const r = render();
  const has = (n: { findAll: ReactTestRenderer['root']['findAll'] }) =>
    n.findAll((x) => x.props.accessibilityLabel === 'Quay lại bài học' && x.props.onPress);
  expect(has(r.root.findByType(ScrollView))).toEqual([]);
  act(() => has(r.root)[0]!.props.onPress());
  expect(mockBack).toHaveBeenCalled();
});

it('tệp PDF trên máy hỏng: vẫn đọc được đoạn trích', async () => {
  mockLocal = [{ documentId: 'd', status: 'present', mime: 'application/pdf', uri: 'x' }];
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<SourceViewerScreen />);
  });
  const out = JSON.stringify(r.toJSON());
  expect(out).toContain('Không mở được tệp PDF');
  expect(out).toContain('ĐOẠN TRÍCH');
});
