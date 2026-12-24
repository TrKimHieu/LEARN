import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AuthProvider, useAuth, type AuthContextValue } from '../auth-context';
import { apiFetch } from '@/lib/api-client';
import { writeLastUser } from '@/lib/last-user';

const mockUser = { id: 'u1', displayName: 'Cũ', email: 'a@example.com', role: 'LEARNER' };
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('@/lib/last-user', () => ({ readLastUser: jest.fn(), writeLastUser: jest.fn() }));
jest.mock('@/lib/api-client', () => ({
  apiFetch: jest.fn(),
  readRefreshToken: jest.fn(async () => 'rt'),
  refreshSession: jest.fn(async () => ({ user: mockUser })),
  setSessionExpiredHandler: jest.fn(),
  storeSession: jest.fn(),
  clearSession: jest.fn(),
}));

it('đổi tên: gọi PATCH /auth/me rồi cập nhật người dùng trong app', async () => {
  (apiFetch as jest.Mock).mockResolvedValue({ user: { ...mockUser, displayName: 'Mới' } });
  let auth!: AuthContextValue;
  let tree!: ReactTestRenderer;
  function Probe() {
    auth = useAuth();
    return null;
  }
  await act(async () => {
    tree = create(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );
  });
  expect(auth.user?.displayName).toBe('Cũ');
  await act(async () => {
    await auth.updateProfile({ displayName: 'Mới' });
  });
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/auth/me', {
    method: 'PATCH',
    body: { displayName: 'Mới' },
  });
  expect(auth.user?.displayName).toBe('Mới');
  expect(writeLastUser).toHaveBeenLastCalledWith(expect.objectContaining({ displayName: 'Mới' }));
  act(() => tree.unmount());
});
