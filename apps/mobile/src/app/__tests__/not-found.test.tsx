import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import NotFoundScreen from '../+not-found';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a) },
  Redirect: () => null,
  Stack: { Screen: () => null },
}));
jest.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({ status: 'signedIn' }) }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

it('nút Về trang Học đưa về tab Học', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<NotFoundScreen />);
  });
  const btn = r.root.find(
    (n) => n.props.accessibilityLabel === 'Về trang Học' && typeof n.props.onPress === 'function',
  );
  act(() => btn.props.onPress());
  expect(mockReplace).toHaveBeenCalledWith('/');
});
