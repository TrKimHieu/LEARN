import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import GenerateScreen from '../flashcards-generate';

let mockParams: Record<string, string> = {};
let mockCourses = [{ id: 'c1', title: 'Sinh' }];
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: undefined }),
  useCostLabel: () => (label: string) => label,
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a) },
  useLocalSearchParams: () => mockParams,
}));
let mockLessonsLoading = false;
let mockNoLessonData = false;
const mockReplace = jest.fn();
const mockRefetch = jest.fn();
let mockCoursesQuery: Record<string, unknown> = {};
let mockActive: string | null = null;
let mockChecking = false;
let mockCancelError: Error | null = null;
let mockStatus: string | null = null;
const mockGenerate = jest.fn(async () => ({ id: 'j1' }));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useCourseOptions: () => ({
    data: { courses: mockCourses },
    refetch: mockRefetch,
    ...mockCoursesQuery,
  }),
  useActiveFlashcardJob: () => mockActive,
  useClearActiveFlashcardJob: () => jest.fn(),
  useCourseLessons: () =>
    mockNoLessonData
      ? { data: undefined, isLoading: false, error: null }
      : mockLessonsLoading
        ? { data: undefined, isLoading: true }
        : { data: { lessons: [] } },
  useCourseDocuments: () => ({
    data: {
      documents: [
        { id: 'd1', filename: 'a.pdf', status: 'EXTRACTED' },
        { id: 'd2', filename: 'b.pdf', status: 'EXTRACTING' },
      ],
    },
  }),
  useGenerateFlashcards: () => ({ mutateAsync: mockGenerate, isPending: false }),
  useFlashcardJob: () => ({
    data: mockStatus ? { id: 'j1', status: mockStatus } : undefined,
    error: null,
  }),
  useGenerateFlashcardsFromText: () => ({ mutateAsync: mockFromText, isPending: false }),
  useCheckingFlashcardJob: () => mockChecking,
  useCancelFlashcardJob: () => ({ mutate: jest.fn(), isPending: false, error: mockCancelError }),
}));
let mockImport: Record<string, unknown> = {};
jest.mock('@/features/import/use-import', () => ({
  useImport: () => ({ state: { phase: 'idle' }, files: [], error: null, ...mockImport }),
}));
const mockFromText = jest.fn(async (_input: unknown) => ({ id: 'j2' }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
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
    r = create(<GenerateScreen />);
  });
  return r;
};
const submit = (r: ReactTestRenderer) =>
  r.root.findAll((n) => n.props.label === 'Tạo thẻ bằng AI' && !!n.props.onPress);

const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string)
    .join('|');

beforeEach(() => {
  jest.clearAllMocks();
  mockCoursesQuery = {};
  mockActive = null;
  mockChecking = false;
  mockCancelError = null;
  mockStatus = null;
  mockImport = {};
});
const fromCourse = (r: ReactTestRenderer) =>
  act(() => r.root.findAll((n) => n.props.label === 'Cách tạo')[0]!.props.onChange('course'));
const has = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.label === label).length > 0;

it('tạo xong thì mở luôn màn duyệt, kèm tên bài', async () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  const r = render();
  await act(async () => submit(r)[0]!.props.onPress());
  mockStatus = 'SUCCEEDED';
  act(() => r.update(<GenerateScreen />));
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/flashcards-drafts',
    params: { job: 'j1', title: 'a.pdf' },
  });
});

it('đang tạo dở mà mở lại: hiện tiến độ, không cho trả credit lần hai', () => {
  mockParams = {};
  mockActive = 'j1';
  mockStatus = 'RUNNING';
  const r = render();
  expect(isPinned(r, 'Dừng')).toBe(true);
  expect(has(r, 'Nguồn')).toBe(false);
});

it('không tải được khoá học: báo lỗi và thử lại, không để màn trắng', () => {
  mockParams = {};
  mockCoursesQuery = { data: undefined, error: new Error('mạng') };
  const r = render();
  fromCourse(r);
  act(() =>
    r.root.findAll((n) => n.props.label === 'Thử lại' && !!n.props.onPress)[0]!.props.onPress(),
  );
  expect(mockRefetch).toHaveBeenCalled();
});

it('chưa có khoá học nào: chỉ đường đi tạo', () => {
  mockParams = {};
  mockCoursesQuery = { data: { courses: [] } };
  const r = render();
  fromCourse(r);
  expect(has(r, 'Tạo khoá học')).toBe(true);
});

it('nhiều khoá: chọn xong thì danh sách khoá thu gọn, bấm để đổi', () => {
  mockParams = { courseId: 'c1' };
  mockCoursesQuery = {
    data: {
      courses: [
        { id: 'c1', title: 'Sinh' },
        { id: 'c2', title: 'Hoá' },
      ],
    },
  };
  const r = render();
  const see = (label: string) =>
    r.root.findAll((n) => n.props.accessibilityLabel === label && !!n.props.onPress);
  expect(see('Hoá')).toHaveLength(0);
  act(() => see('Khoá học Sinh. Đổi')[0]!.props.onPress());
  expect(see('Hoá').length).toBeGreaterThan(0);
});

it('params điền sẵn nguồn', async () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  const r = render();
  await act(async () => submit(r)[0]!.props.onPress());
  expect(mockGenerate).toHaveBeenCalledWith({ documentId: 'd1', count: 10 });
});

it('nguồn đã xoá hoặc chưa trích: không có nút tạo', () => {
  for (const sourceId of ['gone', 'd2']) {
    mockParams = { courseId: 'c1', kind: 'document', sourceId };
    expect(submit(render())).toHaveLength(0);
  }
});

it('một khoá duy nhất thì chọn sẵn', () => {
  mockParams = {};
  const r = render();
  fromCourse(r);
  expect(r.root.findAll((n) => n.props.label === 'Nguồn').length).toBeGreaterThan(0);
});

it('nhiều khoá, chưa chọn: chưa hiện nguồn và nút', () => {
  mockParams = {};
  mockCourses = [...mockCourses, { id: 'c2', title: 'Hoá' }];
  const r = render();
  fromCourse(r);
  expect(submit(r)).toHaveLength(0);
  expect(r.root.findAll((n) => n.props.label === 'Nguồn')).toHaveLength(0);
});

it('đang tải danh sách bài: không báo nhầm là khoá trống', () => {
  mockParams = { courseId: 'c1' };
  mockLessonsLoading = true;
  const shown = JSON.stringify(render().toJSON());
  mockLessonsLoading = false;
  expect(shown).not.toContain('Khoá này chưa có bài học');
});

it('mất mạng, chưa từng tải: báo không tải được chứ không nói khoá trống hay tải mãi', () => {
  mockParams = { courseId: 'c1' };
  mockNoLessonData = true;
  const shown = JSON.stringify(render().toJSON());
  mockNoLessonData = false;
  expect(shown).toContain('Không tải được danh sách');
  mockCoursesQuery = { data: undefined, isLoading: false, error: null };
  expect(JSON.stringify(render().toJSON())).toContain('Không tải được khoá học');
});

it('bài khác đang tạo dở: không gắn tên bài vừa mở vào lượt đó', () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  mockActive = 'j0';
  mockStatus = 'RUNNING';
  const r = render();
  expect(texts(r)).not.toContain('a.pdf');
  mockStatus = 'SUCCEEDED';
  act(() => r.update(<GenerateScreen />));
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/flashcards-drafts',
    params: { job: 'j0' },
  });
});

it('mở lại app, máy chủ báo sau là còn lượt đang chạy: chuyển sang theo dõi', () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  const r = render();
  expect(submit(r).length).toBeGreaterThan(0);
  mockActive = 'j0';
  mockStatus = 'RUNNING';
  act(() => r.update(<GenerateScreen />));
  expect(submit(r)).toHaveLength(0);
  expect(isPinned(r, 'Dừng')).toBe(true);
});

it('tạo hỏng: nói rõ credit đã được hoàn', () => {
  mockParams = {};
  mockActive = 'j1';
  mockStatus = 'FAILED';
  expect(texts(render())).toContain('Credit đã được hoàn');
});

it('đang hỏi máy chủ còn lượt nào chạy không: chưa cho bấm trả credit', () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  mockChecking = true;
  expect(submit(render())[0]!.props.loading).toBe(true);
});

it('bấm Dừng mà hỏng: báo ra, không im lặng', () => {
  mockParams = {};
  mockActive = 'j1';
  mockStatus = 'RUNNING';
  mockCancelError = new Error('mạng');
  expect(texts(render())).toContain('Chưa dừng được');
});

it('tạo thẳng từ tài liệu: gộp các lần thêm, bỏ được từng tệp, không cần khoá học', async () => {
  mockParams = {};
  mockCoursesQuery = { data: { courses: [] } };
  const r = render();
  expect(submit(r)).toHaveLength(0);
  const add = (files: { name: string; text: string }[]) => {
    mockImport = { state: { phase: 'extracting', label: 'Đang đọc' } };
    act(() => r.update(<GenerateScreen />));
    mockImport = { state: { phase: 'review' }, files };
    act(() => r.update(<GenerateScreen />));
  };
  add([
    { name: 'a.pdf', text: 'chữ a' },
    { name: 'b.pdf', text: 'chữ b' },
  ]);
  add([{ name: 'Unit 1', text: 'apple' }]);
  act(() =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === 'Bỏ b.pdf' && !!n.props.onPress)[0]!
      .props.onPress(),
  );
  await act(async () => submit(r)[0]!.props.onPress());
  expect(mockFromText).toHaveBeenCalledWith({
    sources: [
      { name: 'a.pdf', text: 'chữ a' },
      { name: 'Unit 1', text: 'apple' },
    ],
    count: 10,
  });
});
