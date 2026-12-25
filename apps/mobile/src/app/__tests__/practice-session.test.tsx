import { onlineManager } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import PracticeScreen from '../course/[courseId]/lesson/[lessonId]/practice';

let mockDone: (() => void) | undefined;
let mockKeys = false;
let mockExercise: unknown;
const READY = { data: { id: 'e1', questions: [], exercises: [] } };
beforeEach(() => {
  mockPath = undefined;
  mockDone = undefined;
  mockKeys = false;
  mockExercise = READY;
});
jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    setParams: jest.fn(),
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ courseId: 'c1', lessonId: 'l1' }),
}));
jest.mock('@/features/exercises/exercises-api', () => ({
  useExercise: () => mockExercise,
  useGradesOffline: () => mockKeys,
}));
let mockPath: unknown;
jest.mock('@/features/learning/path/path-api', () => ({
  useCoursePath: () => ({ data: mockPath }),
}));
jest.mock('@/features/learning/learning-api', () => ({
  useLessons: () => ({ data: { lessons: [] } }),
}));
let mockOpenMenu: (dirty: boolean) => void;
let mockMenu: Record<string, () => void> = {};
const mockConfirm = jest.fn();
jest.mock('@/lib/use-unsaved', () => ({
  STOP_PRACTICE: 'stop',
  confirmDiscard: (t: unknown) => mockConfirm(t),
}));
jest.mock('@/features/exercises/components/quick-session', () => ({
  QuickSession: (p: { onMenu: (dirty: boolean) => void }) => {
    mockOpenMenu = p.onMenu;
    return 'quick';
  },
}));
jest.mock('@/features/exercises/components/exercise-session', () => ({
  ExerciseSession: (p: { onCourseDone?: () => void }) => {
    mockDone = p.onCourseDone;
    return 'exam';
  },
}));
jest.mock('@/features/exercises/components/result-view', () => ({ ResultView: () => null }));
jest.mock('@/components/ui', () => ({
  Button: () => null,
  EmptyState: () => null,
  ErrorState: ({ title }: { title: string }) => title,
  IconButton: () => null,
  LoadingState: () => null,
  Screen: ({ children }: { children: React.ReactNode }) => children,
  Sheet: (p: { open: boolean; children: React.ReactNode }) => (p.open ? p.children : null),
  MenuGroup: (p: { children: React.ReactNode }) => p.children,
  MenuItem: (p: { label: string; onPress: () => void }) => {
    mockMenu[p.label] = p.onPress;
    return null;
  },
}));

afterEach(() => act(() => onlineManager.setOnline(true)));

it.each([
  [false, 'exam'],
  [true, 'quick'],
])('mạng đổi giữa chừng (lúc mở online=%s) không thay phiên đang làm', (online, kind) => {
  onlineManager.setOnline(online);
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<PracticeScreen />);
  });
  expect(r.toJSON()).toBe(kind);
  act(() => onlineManager.setOnline(!online));
  expect(r.toJSON()).toBe(kind);
  act(() => r.unmount());
});

const renderOffline = () => {
  onlineManager.setOnline(false);
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<PracticeScreen />);
  });
  return r;
};

it('mất mạng nhưng khoá đã tải: vẫn chấm từng câu', () => {
  mockKeys = true;
  expect(renderOffline().toJSON()).toBe('quick');
});

it('mất mạng, bài tập chưa có trên máy: báo lỗi, không để màn trắng', () => {
  mockExercise = { data: undefined, isLoading: false, isError: false, error: null };
  expect(renderOffline().toJSON()).toBe('Không tải được bài tập');
});

it('đang luyện dở mà chuyển Làm kiểu kiểm tra: hỏi trước; chưa làm câu nào thì chuyển luôn', async () => {
  let r!: ReactTestRenderer;
  const switchMode = async (dirty: boolean) => {
    act(() => {
      r = create(<PracticeScreen />);
    });
    act(() => mockOpenMenu(dirty));
    await act(async () => mockMenu['Làm kiểu kiểm tra']!());
  };
  mockConfirm.mockResolvedValue(false);
  await switchMode(true);
  expect(mockConfirm).toHaveBeenCalledWith('stop');
  expect(r.toJSON()).toBe('quick');
  mockConfirm.mockClear();
  await switchMode(false);
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(r.toJSON()).toBe('exam');
});

describe('học hết khoá', () => {
  const path = (status: string) => ({
    units: [{ lessons: [{ id: 'l1', progressStatus: status }] }],
  });
  it('khoá vừa hết trong phiên này: báo hoàn tất, đóng rồi thì thôi', () => {
    mockPath = path('IN_PROGRESS');
    const r = renderOffline();
    expect(mockDone).toBeUndefined();
    mockPath = path('COMPLETED');
    act(() => r.update(<PracticeScreen />));
    expect(mockDone).toBeDefined();
    act(() => mockDone!());
    expect(mockDone).toBeUndefined();
    act(() => r.unmount());
  });
  it('khoá đã hết từ trước, giờ ôn lại: không chúc mừng lần nữa', () => {
    mockPath = path('COMPLETED');
    const r = renderOffline();
    expect(mockDone).toBeUndefined();
    act(() => r.unmount());
  });
});
