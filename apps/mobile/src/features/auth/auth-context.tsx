import { unregisterPushToken } from '@/features/notifications/push-registration';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type {
  LoginInput,
  NativeAuthResponse,
  PatchMeInput,
  RegisterInput,
  UserPublic,
} from '@/contracts';
import {
  apiFetch,
  clearSession,
  readRefreshToken,
  refreshSession,
  setSessionExpiredHandler,
  storeSession,
} from '@/lib/api-client';
import { readLastUser, writeLastUser } from '@/lib/last-user';
import { isTesting, startTesting, stopTesting, subscribeTesting } from '@/lib/testing-mode';
import { setServerDisconnected } from '@/lib/server-connection';

/**
 * `offline`: có phiên đã lưu nhưng không tới được máy chủ lúc mở app — khác `guest` (chưa đăng
 * nhập). Không được đẩy người dùng về màn đăng nhập chỉ vì mất mạng.
 */
export type AuthStatus = 'loading' | 'authed' | 'guest' | 'offline';

export interface AuthContextValue {
  status: AuthStatus;
  user: UserPublic | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  /** Cập nhật người dùng sau khi xác minh email. */
  setVerifiedUser: (user: UserPublic) => void;
  /** Đổi tên hiển thị; người dùng trong context đổi theo kết quả máy chủ. */
  updateProfile: (input: PatchMeInput) => Promise<void>;
  /** Xoá tài khoản (cần mật khẩu), rồi đăng xuất trên máy. */
  deleteAccount: (password: string) => Promise<void>;
  retry: () => void;
  testing: boolean;
  enterTesting: () => Promise<void>;
  exitTesting: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserPublic | null>(null);
  const [attempt, setAttempt] = useState(0);
  const testing = useSyncExternalStore(subscribeTesting, isTesting, () => false);

  const toGuest = useCallback(() => {
    setUser(null);
    setStatus('guest');
    queryClient.clear();
    void writeLastUser(null);
  }, [queryClient]);

  /** Mở app → đổi refresh token trong SecureStore lấy phiên mới. */
  useEffect(() => {
    if (testing) return;
    let cancelled = false;
    (async () => {
      setStatus('loading');
      if (!(await readRefreshToken())) {
        if (!cancelled) setStatus('guest');
        return;
      }
      const session = await refreshSession();
      if (cancelled) return;
      if (session) {
        setUser(session.user as UserPublic);
        setStatus('authed');
        void writeLastUser(session.user as UserPublic);
        return;
      }
      // refreshSession chỉ xoá token khi bị từ chối thật; token còn nghĩa là lỗi mạng.
      if (!(await readRefreshToken())) {
        setStatus('guest');
        return;
      }
      // Mất mạng nhưng phiên còn: vào bằng tài khoản gần nhất để đọc cache offline (R2).
      // Request đầu tiên khi có mạng lại nhận 401 và api-client tự làm mới phiên.
      const last = await readLastUser();
      if (cancelled) return;
      if (last) {
        setUser(last);
        setStatus('authed');
      } else setStatus('offline');
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, testing]);

  const enterTesting = useCallback(async () => {
    await queryClient.cancelQueries();
    // Mode listeners stop real persistence before clearing the shared query cache.
    const session = startTesting();
    queryClient.clear();
    setUser(session.user as UserPublic);
    setStatus('authed');
  }, [queryClient]);

  const exitTesting = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    setUser(null);
    setStatus('loading');
    setServerDisconnected(false);
    stopTesting();
    setAttempt((n) => n + 1);
  }, [queryClient]);

  useEffect(() => {
    setSessionExpiredHandler(toGuest);
    return () => setSessionExpiredHandler(null);
  }, [toGuest]);

  const start = useCallback(async (data: NativeAuthResponse) => {
    await storeSession(data);
    await writeLastUser(data.user as UserPublic);
    // A real login response can arrive after the user has entered Testing.
    if (isTesting()) return;
    setUser(data.user as UserPublic);
    setStatus('authed');
  }, []);

  const login = useCallback(
    async (input: LoginInput) => {
      await start(
        await apiFetch<NativeAuthResponse>('/api/v1/auth/login', { method: 'POST', body: input }),
      );
    },
    [start],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      await start(
        await apiFetch<NativeAuthResponse>('/api/v1/auth/register', {
          method: 'POST',
          body: input,
        }),
      );
    },
    [start],
  );

  const endSession = useCallback(
    async (path: '/api/v1/auth/logout' | '/api/v1/auth/logout-all') => {
      if (isTesting()) {
        await exitTesting();
        return;
      }
      // Gỡ token push trước khi mất access token: máy này thôi nhận push của tài khoản vừa thoát.
      await unregisterPushToken();
      try {
        const refreshToken = await readRefreshToken();
        await apiFetch(path, { method: 'POST', body: refreshToken ? { refreshToken } : undefined });
      } catch {
        // Phiên hết hạn / mất mạng — vẫn đăng xuất trên máy.
      } finally {
        await clearSession();
        toGuest();
      }
    },
    [toGuest, exitTesting],
  );

  const setVerifiedUser = useCallback((next: UserPublic) => {
    setUser(next);
    void writeLastUser(next);
  }, []);

  const updateProfile = useCallback(
    async (input: PatchMeInput) => {
      const res = await apiFetch<{ user: UserPublic }>('/api/v1/auth/me', {
        method: 'PATCH',
        body: input,
      });
      setVerifiedUser(res.user);
    },
    [setVerifiedUser],
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      await apiFetch('/api/v1/auth/me', { method: 'DELETE', body: { password } });
      await clearSession();
      toGuest();
    },
    [toGuest],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login,
      register,
      logout: () => endSession('/api/v1/auth/logout'),
      logoutAll: () => endSession('/api/v1/auth/logout-all'),
      setVerifiedUser,
      updateProfile,
      deleteAccount,
      retry: () => setAttempt((n) => n + 1),
      testing,
      enterTesting,
      exitTesting,
    }),
    [
      status,
      user,
      login,
      register,
      endSession,
      setVerifiedUser,
      updateProfile,
      deleteAccount,
      testing,
      enterTesting,
      exitTesting,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.');
  return ctx;
}
