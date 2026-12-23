import { render, screen, userEvent } from '@testing-library/react-native';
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
async function open(id: string, status: string) {
  await render(
    <DocumentList
      courseId="c1"
      documents={[doc(id, status) as never]}
      isLoading={false}
      error={null}
      onRetry={jest.fn()}
    />,
  );
  await userEvent.press(screen.getByLabelText(`Tài liệu ${id}.pdf`));
}

it('tài liệu đã trích: Tạo thẻ mở màn sinh thẻ kèm nguồn', async () => {
  await open('d1', 'EXTRACTED');
  await userEvent.press(screen.getByRole('button', { name: 'Tạo thẻ' }));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/flashcards-generate',
    params: { courseId: 'c1', kind: 'document', sourceId: 'd1' },
  });
});

it('tài liệu chưa EXTRACTED không có Tạo thẻ', async () => {
  await open('d2', 'EXTRACTING');
  expect(screen.queryByRole('button', { name: 'Tạo thẻ' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Xoá tài liệu' })).toBeOnTheScreen();
});
