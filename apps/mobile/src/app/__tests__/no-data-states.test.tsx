import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import PracticeTab from '../(tabs)/practice';
import CoursesTab from '../(tabs)/courses';
import ConceptsScreen from '../course/[courseId]/concepts';
import EditLessonScreen from '../course/[courseId]/lesson/[lessonId]/edit';
import DeckReviewScreen from '../deck-review';
import HistoryScreen from '../history';
import MistakesScreen from '../mistakes';
import NotificationsScreen from '../notifications';
import ReviewScreen from '../review';
import SourceViewerScreen from '../source-viewer';
import SavedScreen from '../saved';

/**
 * Mất mạng mà chưa có gì trong máy: React Query dừng ở `isLoading=false, error=null, data=undefined`.
 * Màn nào chỉ xét `error` sẽ trắng hoặc quay mãi. Ngược lại, tải lại hỏng không được che dữ liệu đang có.
 */
type Q = { data?: unknown; isLoading: boolean; isError: boolean; error: Error | null };
let mockQ: Q;
const mockQuery = () => ({ ...mockQ, refetch: jest.fn() });
const mockMutation = () => ({ mutate: jest.fn(), isPending: false, isError: false, error: null });
jest.mock('@/features/learning/learning-api', () => ({
  useProgressHistoryPages: () => mockQuery(),
  useLessonSources: () => mockQuery(),
  useLesson: () => mockQuery(),
  usePatchLesson: () => mockMutation(),
}));
jest.mock('@/features/study/study-api', () => ({
  useBookmarks: () => mockQuery(),
  useConcepts: () => mockQuery(),
  useMakeConceptDeck: () => mockMutation(),
}));
jest.mock('@/features/courses/courses-api', () => ({ useCourses: () => mockQuery() }));
jest.mock('@/features/offline/downloads-api', () => ({ useDownloads: () => ({ data: [] }) }));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: null }),
  useCoursePath: () => ({ data: undefined, refetch: jest.fn() }),
}));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDueCards: () => mockQuery(),
  useDueCardCount: () => mockQuery(),
  useDecks: () => mockQuery(),
}));
jest.mock('@/features/reviews/reviews-api', () => ({ useReviewQueue: () => mockQuery() }));
jest.mock('@/features/reviews/mistakes-api', () => ({ useMistakes: () => mockQuery() }));
jest.mock('@/features/home/use-today-plan', () => ({
  useTodayPlan: () => ({ questionsDue: 0, queue: mockQuery(), overview: { refetch: jest.fn() } }),
}));
jest.mock('@/features/notifications/notifications-api', () => ({
  useNotifications: () => mockQuery(),
  useMarkNotificationsRead: () => mockMutation(),
  useMarkAllRead: () => mockMutation(),
}));
jest.mock('@/features/flashcards/components/card-review-session', () => ({
  CardReviewSession: () => null,
}));
jest.mock('@/features/reviews/components/review-session', () => ({ ReviewSession: () => null }));
jest.mock('@/features/reviews/components/mistakes-session', () => ({
  MistakesSession: () => null,
}));
jest.mock('@/features/documents/source-files-api', () => ({
  useLocalSources: () => ({ data: [], isLoading: false }),
  useReattachSource: () => mockMutation(),
}));
jest.mock('@/features/learning/components/lesson-sources', () => ({ SourceCard: () => null }));
jest.mock('@/features/import/extract/pdfjs-source.generated', () => ({
  PDFJS_LIB_SOURCE: '',
  PDFJS_WORKER_SOURCE: '',
}));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: () => undefined }));
jest.mock('@/features/study/components/save-sheet', () => ({ SaveSheet: () => null }));
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({ courseId: 'c', lessonId: 'l', chunkId: 'k' }),
  Stack: { Screen: () => null },
}));
jest.mock('@/components/course-cover', () => ({ CourseCover: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
};
const shows = (r: ReactTestRenderer, text: string) =>
  r.root.findAll((n) => n.props.children === text || n.props.title === text).length > 0;
const none: Q = { isLoading: false, isError: false, error: null };
const failed = (data: unknown): Q => ({
  data,
  isLoading: false,
  isError: true,
  error: new Error('hỏng'),
});
beforeEach(() => {
  jest.clearAllMocks();
});

it.each([
  ['lịch sử', <HistoryScreen key="h" />, 'Không tải được lịch sử'],
  ['đã lưu', <SavedScreen key="s" />, 'Không tải được mục đã lưu'],
  ['khoá học', <CoursesTab key="c" />, 'Không tải được khoá học'],
  ['ôn tập', <PracticeTab key="p" />, 'Không tải được phần ôn tập'],
  ['luyện lỗi sai', <MistakesScreen key="mi" />, 'Không tải được lỗi sai'],
  ['ôn câu hỏi', <ReviewScreen key="re" />, 'Không tải được thẻ ôn'],
  ['ôn thẻ', <DeckReviewScreen key="dr" />, 'Không tải được thẻ cần ôn'],
  ['thuật ngữ', <ConceptsScreen key="co" />, 'Không tải được thuật ngữ'],
  ['thông báo', <NotificationsScreen key="n" />, 'Không tải được thông báo'],
  ['tài liệu nguồn', <SourceViewerScreen key="sv" />, 'Không tải được tài liệu nguồn'],
  ['sửa bài', <EditLessonScreen key="e" />, 'Không tải được bài học'],
])('%s: mất mạng, chưa có dữ liệu thì có lỗi và nút thử lại', (_n, el, title) => {
  mockQ = none;
  expect(shows(render(el), title)).toBe(true);
});

it.each([
  [
    'lịch sử',
    <HistoryScreen key="h" />,
    { pages: [{ items: [] }] },
    'Không tải được lịch sử',
    'Chưa có lần làm bài nào',
  ],
])('%s: tải lại hỏng vẫn giữ dữ liệu cũ', (_n, el, data, error, kept) => {
  mockQ = failed(data);
  const r = render(el);
  expect(shows(r, error)).toBe(false);
  expect(shows(r, kept)).toBe(true);
});

it('ôn tập: chưa đọc được số liệu thì không nói "ôn xong rồi"', () => {
  mockQ = none;
  expect(shows(render(<PracticeTab />), 'Hôm nay bạn ôn xong rồi')).toBe(false);
});

it('sửa bài: tải lại hỏng giữa lúc đang gõ không được che ô soạn', () => {
  mockQ = failed({ title: 'Bài một', summary: '', contentMd: 'x' });
  const r = render(<EditLessonScreen />);
  expect(shows(r, 'Không tải được bài học')).toBe(false);
  expect(r.root.findAll((n) => n.props.label === 'Tiêu đề').length).toBeGreaterThan(0);
});
