import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { FeedbackPrompt } from '../feedback-prompt';

const mockKv = { get: async () => null, set: jest.fn() };
jest.mock('@/features/offline/offline-provider', () => ({ useOffline: () => ({ kv: mockKv }) }));
jest.mock('../feedback-api', () => ({
  useSubmitFeedback: () => ({ mutateAsync: jest.fn(), isPending: false, isError: false }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const ui = (when: boolean) => (
  <FeedbackPrompt
    title="Bài học thế nào?"
    when={when}
    delayMs={0}
    items={[{ topic: 'LESSON', question: 'USEFULNESS', label: 'Có ích không?' } as never]}
  />
);

it('đã hiện rồi mà điều kiện hết đúng thì ẩn đi, đúng lại thì hiện lại', async () => {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(ui(true));
  });
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
  const shown = () => JSON.stringify(r.toJSON()) ?? '';
  expect(shown()).toContain('Bài học thế nào?');
  act(() => r.update(ui(false)));
  expect(shown()).not.toContain('Bài học thế nào?');
  act(() => r.update(ui(true)));
  expect(shown()).toContain('Bài học thế nào?');
  act(() => r.unmount());
});
