import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AccountScreen from '../account';

const mockLogoutAll = jest.fn();
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ logoutAll: mockLogoutAll }),
}));
jest.mock('@/features/auth/use-end-session', () => ({
  useEndSession: () => (end: () => Promise<void>) => end(),
}));
jest.mock('@/features/auth/components/profile-card', () => ({ ProfileCard: () => null }));
jest.mock('@/features/diagnostics/crash-tools', () => ({ CrashTools: () => null }));
jest.mock('@/lib/dialog', () => ({ confirmAction: async () => true }));
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

it('đăng xuất mọi thiết bị không tới được máy chủ: báo lỗi trên màn', async () => {
  mockLogoutAll.mockRejectedValue(new Error('Không kết nối được máy chủ.'));
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<AccountScreen />);
  });
  await act(async () =>
    r.root
      .findAll((n) => n.props.label === 'Đăng xuất mọi thiết bị' && !!n.props.onPress)[0]!
      .props.onPress(),
  );
  expect(
    r.root.findAll((n) => n.props.children === 'Không kết nối được máy chủ.').length,
  ).toBeGreaterThan(0);
});
