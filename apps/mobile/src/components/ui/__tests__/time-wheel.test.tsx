import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ScrollView } from 'react-native';
import { TimeWheel } from '../time-wheel';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => true }));
jest.mock('@/lib/feedback', () => ({ playFeedback: jest.fn() }));

const render = (onChange: (h: number) => void, value = 19) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<TimeWheel hours={[17, 18, 19, 20]} value={value} onChange={onChange} />);
  });
  return r;
};
const wheel = (r: ReactTestRenderer) =>
  r.root.findAll((n) => n.props.accessibilityRole === 'adjustable')[0]!;

it('cuộn tới đâu chọn giờ đó', () => {
  const onChange = jest.fn();
  const r = render(onChange);
  act(() =>
    r.root.findByType(ScrollView).props.onScroll({ nativeEvent: { contentOffset: { y: 0 } } }),
  );
  expect(onChange).toHaveBeenLastCalledWith(17);
});

it('trình đọc màn hình tăng giảm được, không vượt quá đầu cuối', () => {
  const onChange = jest.fn();
  const r = render(onChange, 20);
  expect(wheel(r).props.accessibilityValue).toEqual({ text: '20:00' });
  act(() => wheel(r).props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));
  expect(onChange).not.toHaveBeenCalled();
  act(() => wheel(r).props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
  expect(onChange).toHaveBeenCalledWith(19);
});
