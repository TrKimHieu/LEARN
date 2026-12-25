import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import BlockedScreen from '../blocked';

const mockUnblock = jest.fn();
let mockList: unknown[] = [];
jest.mock('@/features/moderation/moderation-api', () => ({
  useBlockedUsers: () => ({ data: { blocked: mockList }, isLoading: false, refetch: jest.fn() }),
  useUnblockUser: () => ({ mutate: mockUnblock, isPending: false, error: null }),
}));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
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
    r = create(<BlockedScreen />);
  });
  return r;
};
const text = (r: ReactTestRenderer) =>
  JSON.stringify(r.toJSON(), (k, v) => (k === 'refreshControl' ? undefined : v));

it('chưa chặn ai', () => {
  expect(text(render())).toContain('Chưa chặn ai');
});

it('bỏ chặn đúng người', () => {
  mockList = [{ userId: 'u1', displayName: 'Lan', blockedAt: '2026-12-01T00:00:00Z' }];
  const r = render();
  expect(text(r)).toContain('Lan');
  act(() =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === 'Bỏ chặn Lan' && !!n.props.onPress)[0]!
      .props.onPress(),
  );
  expect(mockUnblock).toHaveBeenCalledWith('u1');
});
