import { act, create } from 'react-test-renderer';
import { Button } from '@/components/ui';
import { ResultView } from '../components/result-view';

jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { dismissTo: (...a: unknown[]) => mockDismissTo(...a) },
}));
const mockDonePopup = jest.fn();
jest.mock('@/features/courses/components/course-done-popup', () => ({
  CourseDonePopup: () => {
    mockDonePopup();
    return null;
  },
}));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/celebrate', () => ({ Confetti: () => null }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
jest.mock('@/features/study/components/save-sheet', () => ({ SaveSheet: () => null }));
jest.mock('@/features/study/study-api', () => ({
  useBookmarks: () => ({ data: undefined }),
  findBookmark: () => undefined,
}));
jest.mock('@/features/learning/path/path-api', () => ({ useCoursePath: () => ({}) }));

const mockDismissTo = jest.fn();
let shown = '';
function labels(
  passed: boolean,
  nextLesson?: { title: string; open: () => void },
  lessonCompleted = passed,
  onCourseDone?: () => void,
) {
  let r!: ReturnType<typeof create>;
  act(() => {
    r = create(
      <ResultView
        data={{ questions: [], exercises: [], passScore: 70 } as never}
        result={
          {
            results: [],
            passed,
            score: 80,
            maxScore: 100,
            attemptNo: 1,
            lessonCompleted,
          } as never
        }
        answers={{}}
        nextLesson={nextLesson}
        courseId="c1"
        onCourseDone={onCourseDone}
        onRetry={jest.fn()}
        onOpenExercise={jest.fn()}
      />,
    );
  });
  shown = JSON.stringify(r.toJSON());
  const found = r.root.findAllByType(Button).map((n) => n.props.label);
  act(() => r.unmount());
  return found;
}

it('làm lại bài cũ mà chưa đạt: không báo hoàn thành bài học', () => {
  labels(false, undefined, true);
  expect(shown).not.toContain('hoàn thành cả bài học');
  labels(true);
  expect(shown).toContain('hoàn thành cả bài học');
});

it('chưa đạt hoặc hết bài: lối về bài học có chữ', () => {
  expect(labels(false)).toEqual(expect.arrayContaining(['Về bài học', 'Làm lại']));
  expect(labels(true)).toContain('Về bài học');
});

it('còn bài học tiếp: chỉ Làm lại và Bài học tiếp', () => {
  const l = labels(true, { title: 'B', open: jest.fn() });
  expect(l).toEqual(expect.arrayContaining(['Làm lại', 'Bài học tiếp']));
  expect(l).not.toContain('Về bài học');
});

it('Về bài học mở đúng bài, kể cả khi vào luyện tập từ tab Tiến độ', () => {
  let r!: ReturnType<typeof create>;
  act(() => {
    r = create(
      <ResultView
        courseId="c1"
        lessonId="l1"
        data={{ questions: [], exercises: [], passScore: 70 } as never}
        result={{ results: [], passed: false, score: 0, maxScore: 100, attemptNo: 1 } as never}
        answers={{}}
        onRetry={jest.fn()}
        onOpenExercise={jest.fn()}
      />,
    );
  });
  act(() =>
    r.root
      .findAllByType(Button)
      .find((b) => b.props.label === 'Về bài học')!
      .props.onPress(),
  );
  expect(mockDismissTo).toHaveBeenCalledWith(
    expect.objectContaining({ params: { courseId: 'c1', lessonId: 'l1' } }),
  );
  act(() => r.unmount());
});

it('vừa xong bài cuối cùng của khoá: hiện thông báo hoàn tất, các nút giữ nguyên', () => {
  expect(labels(true, undefined, true, jest.fn())).toContain('Về bài học');
  expect(mockDonePopup).toHaveBeenCalled();
  mockDonePopup.mockClear();
  labels(true);
  labels(false, undefined, false, jest.fn());
  expect(mockDonePopup).not.toHaveBeenCalled();
});
