import { act, create } from 'react-test-renderer';
import { clearWidget, useWidgetSync } from '../widget';

jest.mock('expo-modules-core', () => {
  const native = { setData: jest.fn(), canPin: () => true, pin: () => true };
  return { requireOptionalNativeModule: () => native };
});
const { setData } = (
  jest.requireMock('expo-modules-core') as {
    requireOptionalNativeModule: () => { setData: jest.Mock };
  }
).requireOptionalNativeModule();

type Args = Parameters<typeof useWidgetSync>;
function Probe({ args }: { args: Args }) {
  useWidgetSync(...args);
  return null;
}
const path = {
  courseId: 'c1',
  units: [
    {
      lessons: [
        { id: 'l1', title: 'A', progressStatus: 'COMPLETED' },
        { id: 'l2', title: 'Flexbox', progressStatus: 'NOT_STARTED' },
      ],
    },
  ],
} as unknown as Args[2];

it('ghi chuỗi, số câu cần ôn và bài học tiếp; chưa tải xong thì giữ bản cũ', () => {
  let r!: ReturnType<typeof create>;
  act(() => {
    r = create(<Probe args={[undefined, 0, undefined]} />);
  });
  expect(setData).not.toHaveBeenCalled();
  act(() => r.update(<Probe args={[{ activeStreak: 7, lastStudyDay: '2026-12-24' }, 3, path]} />));
  expect(JSON.parse(setData.mock.calls[0][0])).toEqual({
    lang: 'vi',
    streak: 7,
    lastStudyDay: '2026-12-24',
    due: 3,
    lessonTitle: 'Flexbox',
    lessonLink: 'learn://course/c1/lesson/l2',
  });
});

it('đăng xuất thì xoá', () => {
  clearWidget();
  expect(setData).toHaveBeenLastCalledWith(null);
});
