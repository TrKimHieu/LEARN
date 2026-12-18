import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import CourseDetailScreen from '../course/[courseId]/index';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockPatch = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
    back: jest.fn(),
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ courseId: 'c1' }),
}));
const course = { id: 'c1', title: 'Sinh học', access: 'OWNER', hidden: false, ownerName: null };
const q = (data: unknown) => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});
const m = () => ({ mutate: jest.fn(), isPending: false, error: null });
jest.mock('@/features/courses/courses-api', () => ({
  useCourse: () => q(course),
  useCourseDocuments: () => q({ documents: [{ id: 'd1', status: 'EXTRACTED' }] }),
  useDeleteCourse: () => m(),
}));
jest.mock('@/features/sharing/sharing-api', () => ({
  useCourseMembers: () => q({ members: [] }),
  useHideCourse: () => m(),
  useUnhideCourse: () => m(),
  useLeaveCourse: () => m(),
}));
jest.mock('@/features/sharing/course-permissions', () => ({
  courseRole: () => ({ canEdit: true, isViewer: false, hidden: false }),
}));
jest.mock('@/features/learning/learning-api', () => ({ useLessons: () => q({ lessons: [] }) }));
jest.mock('@/features/learning/path/path-api', () => ({
  usePatchPrefs: () => ({ mutate: (...a: unknown[]) => mockPatch(...a) }),
}));
jest.mock('@/features/courses/components/course-header', () => ({ CourseHeader: () => null }));
const mockDocList = jest.fn((_: unknown) => null);
jest.mock('@/features/documents/components/document-list', () => ({
  DocumentList: (p: unknown) => mockDocList(p),
}));
jest.mock('@/features/documents/components/document-upload', () => ({
  DocumentUpload: () => null,
}));
jest.mock('@/features/learning/components/course-lessons', () => ({ CourseLessons: () => null }));
jest.mock('@/features/ai/components/generate-lessons-card', () => ({
  GenerateLessonsCard: () => null,
}));
jest.mock('@/features/ai/components/ai-job-progress', () => ({ AiJobProgress: () => null }));
jest.mock('@/features/sharing/share-panel', () => ({ SharePanel: () => null }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<CourseDetailScreen />);
  });
  return r;
};
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

beforeEach(() => jest.clearAllMocks());

it('không còn mục Lộ trình bài học; tài liệu mở sẵn', () => {
  const r = render();
  expect(texts(r)).not.toContain('Lộ trình bài học');
  expect(mockDocList).toHaveBeenCalled();
});

it('Thêm tài liệu mở màn thêm tài liệu của khoá', () => {
  const r = render();
  press(r, 'Thêm tài liệu');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/course/new', params: { courseId: 'c1' } });
});

it('Học khoá này: đặt làm khoá đang học rồi sang tab Học', () => {
  const r = render();
  press(r, 'Học khoá này');
  expect(mockPatch).toHaveBeenCalledWith({ activeCourseId: 'c1' });
  expect(mockNavigate).toHaveBeenCalledWith('/');
});

it('Xoá khoá học nằm sau tiêu đề Vùng nguy hiểm', () => {
  const t = texts(render());
  expect(t.indexOf('Vùng nguy hiểm')).toBeGreaterThanOrEqual(0);
  expect(t.indexOf('Vùng nguy hiểm')).toBeLessThan(t.indexOf('Xoá khoá học'));
});
