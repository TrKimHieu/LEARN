import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState } from 'react-native';
import { useUndoable } from '../use-undoable';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => () => void) =>
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
}));

const commit = jest.fn();
let hook: ReturnType<typeof useUndoable<string>>;
let tree: ReactTestRenderer;
let onAppState: (state: string) => void;
function Probe() {
  const v = useUndoable<string>(commit);
  useEffect(() => {
    hook = v;
  });
  return null;
}

beforeEach(() => {
  jest.useFakeTimers();
  commit.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    onAppState = fn as never;
    return { remove: jest.fn() } as never;
  });
  act(() => void (tree = create(<Probe />)));
});
afterEach(() => jest.useRealTimers());

it('hoàn tác trong 5 giây: không gửi gì', () => {
  act(() => hook.add('a'));
  expect(hook.pending).toBe('a');
  act(() => hook.undo());
  act(() => jest.advanceTimersByTime(10_000));
  expect(hook.pending).toBeNull();
  expect(commit).not.toHaveBeenCalled();
});

it('hết giờ thì gửi đúng một lần', () => {
  act(() => hook.add('a'));
  act(() => jest.advanceTimersByTime(4_999));
  expect(commit).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(10_000));
  expect(commit.mock.calls).toEqual([['a']]);
  expect(hook.pending).toBeNull();
});

it('xoá mục khác, đưa app xuống nền, rời màn: gửi ngay mục đang giữ', () => {
  act(() => hook.add('a'));
  act(() => hook.add('b'));
  expect(commit.mock.calls).toEqual([['a']]);
  act(() => onAppState('background'));
  expect(commit.mock.calls).toEqual([['a'], ['b']]);
  act(() => hook.add('c'));
  act(() => tree.unmount());
  expect(commit.mock.calls).toEqual([['a'], ['b'], ['c']]);
});
