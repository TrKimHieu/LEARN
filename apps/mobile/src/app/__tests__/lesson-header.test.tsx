import { Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import LessonScreen from '../course/[courseId]/lesson/[lessonId]/index';

const mockReplace = jest.fn();
let mockHeader: (() => React.ReactNode) | undefined;
jest.mock('@/features/study/components/save-sheet', () => ({ SaveSheet: () => null }));
jest.mock('@/features/study/study-api', () => ({ useBookmarks: () => ({ data: undefined }), findBookmark: () => undefined }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a), back: jest.fn() },
  Stack: {
    Screen: (p: { options: { headerRight?: () => React.ReactNode } }) => {
      mockHeader = p.options.headerRight;
      return p.options.headerRight?.() ?? null;
    },
  },
  useLocalSearchParams: () => ({ courseId: 'c1', lessonId: 'l1' }),
}));
const lesson = {
  id: 'l1',
  title: 'Tế bào',
  summary: null,
  contentMd: '## Màng\nA.\n## Bào quan\nB.',
  estimatedMinutes: null,
  confidence: 'HIGH',
  editedByUserAt: null,
  sourceChunkIds: [],
  progress: { status: 'IN_PROGRESS', bestScore: null },
};
jest.mock('@/features/learning/learning-api', () => ({
  useLesson: () => ({ data: lesson, isLoading: false, isError: false, refetch: jest.fn() }),
  useLessons: () => ({
    data: { lessons: [{ id: 'l1', title: 'Tế bào' }, { id: 'l2', title: 'Nhân' }] },
  }),
  useStartLesson: () => ({ mutate: jest.fn() }),
  useDeleteLesson: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock('@/features/exercises/exercises-api', () => ({ useExercise: () => ({ data: undefined }) }));
jest.mock('@/features/offline/offline-provider', () => ({ useOffline: () => ({ kv: null }) }));
jest.mock('@/lib/today-store', () => ({
  readToday: async () => null,
  writeToday: async () => undefined,
  markTodayDone: async () => undefined,
}));
jest.mock('@/lib/speech', () => ({
  useSpeak: () => ({ speaking: false, stop: jest.fn(), toggle: jest.fn() }),
}));
jest.mock('@/components/markdown', () => ({ Markdown: () => null, useMarkdown: () => ({ tokens: [] }) }));
jest.mock('@/features/learning/components/quick-question', () => ({ QuickQuestion: () => null }));
jest.mock('@/features/learning/components/lesson-sources', () => ({
  CitationDetail: () => null,
  LessonSources: () => null,
  LowConfidenceNotice: () => null,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = async () => {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<LessonScreen />);
  });
  return r;
};
const labels = (root: ReactTestRenderer['root']) => [
  ...new Set(
    root
      .findAll((n) => typeof n.props.accessibilityLabel === 'string' && !!n.props.onPress)
      .map((n) => n.props.accessibilityLabel as string),
  ),
];
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]!
      .props.onPress(),
  );

it('header chỉ có đọc to và Thêm; thanh đáy không còn nút sang bài', async () => {
  const r = await render();
  let header!: ReactTestRenderer;
  act(() => {
    header = create(<>{mockHeader!()}</>);
  });
  expect(labels(header.root)).toEqual(['Đọc to bước này', 'Thêm']);
  expect(labels(r.root).some((l) => l.startsWith('Bài sau'))).toBe(false);
});

it('menu Thêm: Bài sau thay route; có Sửa và Xoá', async () => {
  const r = await render();
  press(r, 'Thêm');
  expect(labels(r.root)).toEqual(expect.arrayContaining(['Sửa bài học', 'Xoá bài học']));
  press(r, 'Tạo thẻ');
  expect(jest.requireMock('expo-router').router.push).toHaveBeenCalledWith({
    pathname: '/flashcards-generate',
    params: { courseId: 'c1', kind: 'lesson', sourceId: 'l1' },
  });
  press(r, 'Thêm');
  press(r, 'Bài sau');
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/course/[courseId]/lesson/[lessonId]',
    params: { courseId: 'c1', lessonId: 'l2' },
  });
});

it('Mục lục hiện ngay trong bảng Thêm, không mở Modal thứ hai', async () => {
  const r = await render();
  press(r, 'Thêm');
  press(r, 'Mục lục');
  const open = r.root.findAll((n) => n.type === Modal && n.props.visible === true);
  expect(open).toHaveLength(1);
  // Vẫn là bảng Thêm (có nút Đóng), không phải Modal Mục lục riêng.
  expect(open[0]!.findAll((n) => n.props.accessibilityLabel === 'Đóng').length).toBeGreaterThan(0);
  expect(r.root.findAll((n) => n.props.children === '2. Bào quan').length).toBeGreaterThan(0);
});
