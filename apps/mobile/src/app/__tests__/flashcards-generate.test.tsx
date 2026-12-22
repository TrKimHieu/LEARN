import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import GenerateScreen from '../flashcards-generate';

let mockParams: Record<string, string> = {};
let mockCourses = [{ id: 'c1', title: 'Sinh' }];
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: undefined }),
  useCostLabel: () => (label: string) => label,
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
const mockGenerate = jest.fn(async () => ({ id: 'j1' }));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useCourseOptions: () => ({ data: { courses: mockCourses } }),
  useCourseLessons: () => ({ data: { lessons: [] } }),
  useCourseDocuments: () => ({
    data: {
      documents: [
        { id: 'd1', filename: 'a.pdf', status: 'EXTRACTED' },
        { id: 'd2', filename: 'b.pdf', status: 'EXTRACTING' },
      ],
    },
  }),
  useGenerateFlashcards: () => ({ mutateAsync: mockGenerate, isPending: false }),
  useFlashcardJob: () => ({ data: undefined, error: null }),
  useCancelFlashcardJob: () => ({ mutate: jest.fn(), isPending: false }),
}));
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
  r.root.findAll((n) => n.props.label === 'Sinh thẻ bằng AI' && !!n.props.onPress);

beforeEach(() => jest.clearAllMocks());

it('params điền sẵn nguồn', async () => {
  mockParams = { courseId: 'c1', kind: 'document', sourceId: 'd1' };
  const r = render();
  await act(async () => submit(r)[0]!.props.onPress());
  expect(mockGenerate).toHaveBeenCalledWith({ documentId: 'd1', count: 10 });
});

it('nguồn đã xoá hoặc chưa trích: không có nút sinh', () => {
  for (const sourceId of ['gone', 'd2']) {
    mockParams = { courseId: 'c1', kind: 'document', sourceId };
    expect(submit(render())).toHaveLength(0);
  }
});

it('một khoá duy nhất thì chọn sẵn', () => {
  mockParams = {};
  expect(render().root.findAll((n) => n.props.label === 'Nguồn').length).toBeGreaterThan(0);
});

it('nhiều khoá, chưa chọn: chưa hiện nguồn và nút', () => {
  mockParams = {};
  mockCourses = [...mockCourses, { id: 'c2', title: 'Hoá' }];
  const r = render();
  expect(submit(r)).toHaveLength(0);
  expect(r.root.findAll((n) => n.props.label === 'Nguồn')).toHaveLength(0);
});
