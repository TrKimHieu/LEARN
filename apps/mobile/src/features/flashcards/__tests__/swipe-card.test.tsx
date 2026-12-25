import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { act, render } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme/theme';
import { SwipeCard } from '../components/swipe-card';

jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.useFakeTimers();

const onSwipe = jest.fn();
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
async function swipe(to: number, enabled = true) {
  onSwipe.mockClear();
  await render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <ThemeProvider>
          <SwipeCard enabled={enabled} onSwipe={onSwipe} resetKey="1" cardKey="1">
            <Text>Thẻ</Text>
          </SwipeCard>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
  await act(async () => {
    fireGestureHandler(getByGestureTestId('swipe-card') as never, [
      { translationX: 0 },
      { translationX: to / 2 },
      { translationX: to },
    ]);
    jest.advanceTimersByTime(1_000);
  });
}

it('vuốt phải quá ngưỡng là Thuộc, vuốt trái là Chưa thuộc', async () => {
  await swipe(150);
  expect(onSwipe.mock.calls).toEqual([['GOOD']]);
  await swipe(-150);
  expect(onSwipe.mock.calls).toEqual([['AGAIN']]);
});

it('vuốt chưa tới ngưỡng thì thẻ về chỗ cũ, không chấm', async () => {
  await swipe(60);
  expect(onSwipe).not.toHaveBeenCalled();
});
