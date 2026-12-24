import { AccessibilityInfo } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useReducedMotion } from '../use-reduced-motion';

const seen: boolean[] = [];
function Probe() {
  seen.push(useReducedMotion());
  return null;
}

it('cả app hỏi hệ điều hành một lần, đổi cài đặt thì mọi nơi cùng đổi', async () => {
  const ask = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const listen = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() } as never);
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <>
        <Probe />
        <Probe />
        <Probe />
      </>,
    );
  });
  expect(ask).toHaveBeenCalledTimes(1);
  expect(listen).toHaveBeenCalledTimes(1);
  expect(seen.slice(-3)).toEqual([true, true, true]);
  act(() => (listen.mock.calls[0]![1] as unknown as (v: boolean) => void)(false));
  expect(seen.slice(-3)).toEqual([false, false, false]);
  act(() => tree.unmount());
});
