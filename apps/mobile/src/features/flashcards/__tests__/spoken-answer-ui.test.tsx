import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from '@/components/ui';
import { SpokenAnswer } from '../components/spoken-answer';

const mockReset = jest.fn();
jest.mock('../flashcards-api', () => ({
  useCheckCardAnswer: () => ({ mutate: jest.fn(), reset: mockReset, data: { verdict: 'match' } }),
}));
jest.mock('@/lib/dictation', () => ({
  useDictation: () => ({ available: true, listening: false, start: jest.fn(), stop: jest.fn() }),
}));
jest.mock('@/lib/speech', () => ({ langOf: () => 'vi-VN' }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));

it('nói lại thì bỏ kết quả của lần trước', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<SpokenAnswer cardId="k" back="táo" />);
  });
  act(() => r.root.findByType(Button).props.onPress());
  expect(mockReset).toHaveBeenCalledTimes(1);
  act(() => r.unmount());
});
