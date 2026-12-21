import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { DocumentList } from '../components/document-list';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('../source-files-api', () => ({
  useDeleteDocument: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useLocalSources: () => ({ data: [] }),
  useReattachSource: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const doc = (id: string, status: string) => ({
  id,
  filename: `${id}.pdf`,
  status,
  sizeBytes: 10,
  pageCount: null,
  createdAt: '',
  errorMessage: null,
});
const open = (id: string, status: string) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(
      <DocumentList
        courseId="c1"
        documents={[doc(id, status) as never]}
        isLoading={false}
        error={null}
        onRetry={jest.fn()}
      />,
    );
  });
  act(() =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === `Tài liệu ${id}.pdf` && !!n.props.onPress)[0]!
      .props.onPress(),
  );
  return r;
};
const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.label === label && !!n.props.onPress);

it('tài liệu đã trích: Tạo thẻ mở màn sinh thẻ kèm nguồn', () => {
  const r = open('d1', 'EXTRACTED');
  act(() => button(r, 'Tạo thẻ')[0]!.props.onPress());
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/flashcards-generate',
    params: { courseId: 'c1', kind: 'document', sourceId: 'd1' },
  });
});

it('tài liệu chưa EXTRACTED không có Tạo thẻ', () => {
  const r = open('d2', 'EXTRACTING');
  expect(button(r, 'Tạo thẻ')).toHaveLength(0);
  expect(button(r, 'Xoá tài liệu').length).toBeGreaterThan(0);
});
