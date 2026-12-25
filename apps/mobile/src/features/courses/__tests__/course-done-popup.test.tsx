import { Share } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CourseDonePopup } from '../components/course-done-popup';

let mockCourse: Record<string, unknown>;
const mockSend = jest.fn();
const mockMascot = jest.fn((_: unknown) => null);
jest.mock('../courses-api', () => ({ useCourse: () => ({ data: mockCourse }) }));
jest.mock('@/features/sharing/share-panel', () => ({
  useShareLinkSender: () => ({ send: mockSend, sending: false, error: null }),
}));
jest.mock('@/components/mascot', () => ({ Mascot: (p: unknown) => mockMascot(p) }));
jest.mock('@/components/celebrate', () => ({ Confetti: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const onClose = jest.fn();
const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<CourseDonePopup courseId="c1" onClose={onClose} />);
  });
  return r;
};
const press = (r: ReactTestRenderer, label: string) =>
  act(async () =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === label && !!n.props.onPress)[0]!
      .props.onPress(),
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockCourse = {
    title: 'Sinh học',
    access: 'OWNER',
    stats: { totalLessons: 4, averageScore: 86.4 },
  };
});

it('mascot ăn mừng, tên khoá và tổng kết; đóng được', async () => {
  const r = render();
  const text = JSON.stringify(r.toJSON());
  expect(text).toContain('Bạn đã học hết khoá!');
  expect(text).toContain('Sinh học');
  expect(text).toContain('4 bài · Điểm trung bình 86');
  expect(mockMascot).toHaveBeenCalledWith(expect.objectContaining({ state: 'celebrate' }));
  await press(r, 'Tuyệt vời');
  expect(onClose).toHaveBeenCalled();
});

it('chủ khoá chia sẻ link của khoá', async () => {
  await press(render(), 'Chia sẻ');
  expect(mockSend).toHaveBeenCalled();
});

it('người học không tạo được link: chia sẻ thành tích', async () => {
  mockCourse.access = 'VIEWER';
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await press(render(), 'Chia sẻ');
  expect(mockSend).not.toHaveBeenCalled();
  expect(share.mock.calls[0]![0]).toEqual({ message: expect.stringContaining('Sinh học') });
});
