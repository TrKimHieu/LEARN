import { unregisterPushToken } from '@/features/notifications/push-registration';
import { cancelReminders } from '@/features/reviews/server-push';
import { clearWidget } from '@/features/widget/widget';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  LoginInput,
  NativeAuthResponse,
  PatchMeInput,
  RegisterInput,
  RegisterResponse,
  UserPublic,
} from '@/contracts';
import {
  ApiClientError,
  apiFetch,
  clearSession,
  readRefreshToken,
  refreshSession,
  setSessionExpiredHandler,
  storeSession,
} from '@/lib/api-client';
import { readLastUser, readPendingEmail, writeLastUser, writePendingEmail } from '@/lib/last-user';
import { tr } from '@/i18n';

/**
 * `offline`: có phiên đã lưu nhưng không tới được máy chủ lúc mở app — khác `guest` (chưa đăng
 * nhập). Không được đẩy người dùng về màn đăng nhập chỉ vì mất mạng.
 */
export type AuthStatus = 'loading' | 'authed' | 'guest' | 'offline';

export interface AuthContextValue {
  status: AuthStatus;
  user: UserPublic | null;
  login: (input: LoginInput) => Promise<void>;
  /** Tạo tài khoản, chưa có phiên: chuyển sang màn nhập mã OTP (`pendingEmail`). */
  register: (input: RegisterInput) => Promise<void>;
  /** Email đã đăng ký nhưng chưa nhập mã OTP; khác null thì app chỉ mở màn xác minh. */
  pendingEmail: string | null;
  /** Nhập đúng mã → máy chủ cấp phiên, vào app. */
  verifyEmail: (code: string) => Promise<void>;
  /** Bỏ email đang chờ xác minh, quay về màn đăng nhập/đăng ký. */
  cancelVerify: () => void;
  logout: (wipe?: () => Promise<void>) => Promise<void>;
  /**
   * Ném lỗi khi không tới được máy chủ: chỉ thoát máy này mà báo xong thì thiết bị bị mất vẫn vào được.
   * `wipe` dọn dữ liệu trên máy, chỉ chạy khi máy chủ đã nhận.
   */
  logoutAll: (wipe?: () => Promise<void>) => Promise<void>;
  /** Cập nhật người dùng sau khi xác minh email. */
  setVerifiedUser: (user: UserPublic) => void;
  /** Đổi tên hiển thị; người dùng trong context đổi theo kết quả máy chủ. */
  updateProfile: (input: PatchMeInput) => Promise<void>;
  /** Xoá tài khoản (cần mật khẩu), rồi đăng xuất trên máy. */
  deleteAccount: (password: string, wipe?: () => Promise<void>) => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserPublic | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pendingEmail, setPending] = useState<string | null>(null);
  const setPendingEmail = useCallback((email: string | null) => {
    setPending(email);
    void writePendingEmail(email);
  }, []);

  const toGuest = useCallback(() => {
    setUser(null);
    setStatus('guest');
    queryClient.clear();
    void writeLastUser(null);
    void cancelReminders();
    clearWidget();
  }, [queryClient]);

  /** Mở app → đổi refresh token trong SecureStore lấy phiên mới. */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus('loading');
      if (!(await readRefreshToken())) {
        const waiting = await readPendingEmail();
        if (cancelled) return;
        setPending(waiting);
        toGuest();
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
        toGuest();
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
  }, [attempt, toGuest]);

  useEffect(() => {
    setSessionExpiredHandler(toGuest);
    return () => setSessionExpiredHandler(null);
  }, [toGuest]);

  const start = useCallback(
    async (data: NativeAuthResponse) => {
      await storeSession(data);
      await writeLastUser(data.user as UserPublic);
      setPendingEmail(null);
      setUser(data.user as UserPublic);
      setStatus('authed');
    },
    [setPendingEmail],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      try {
        await start(
          await apiFetch<NativeAuthResponse>('/api/v1/auth/login', { method: 'POST', body: input }),
        );
      } catch (err) {
        // Mật khẩu đúng nhưng email chưa xác minh: máy chủ đã gửi mã, mở màn nhập mã.
        if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_VERIFIED') {
          setPendingEmail(input.email);
          return;
        }
        throw err;
      }
    },
    [start, setPendingEmail],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const res = await apiFetch<RegisterResponse>('/api/v1/auth/register', {
        method: 'POST',
        body: input,
      });
      setPendingEmail(res.user.email);
    },
    [setPendingEmail],
  );

  const verifyEmail = useCallback(
    async (code: string) => {
      // Phiên cũ còn lưu nhưng chưa xác minh (trước khi bắt buộc OTP) thì dùng email của nó.
      const email = pendingEmail ?? user?.email;
      if (!email) throw new Error(tr('Không có email cần xác minh.'));
      await start(
        await apiFetch<NativeAuthResponse>('/api/v1/auth/verify-email', {
          method: 'POST',
          body: { email, code },
        }),
      );
    },
    [pendingEmail, user, start],
  );

  const cancelVerify = useCallback(() => setPendingEmail(null), [setPendingEmail]);

  const logout = useCallback(
    async (wipe?: () => Promise<void>) => {
      // Gỡ token push trước khi mất access token: máy này thôi nhận push của tài khoản vừa thoát.
      await unregisterPushToken();
      try {
        const refreshToken = await readRefreshToken();
        await apiFetch('/api/v1/auth/logout', {
          method: 'POST',
          body: refreshToken ? { refreshToken } : undefined,
        });
      } catch {
        // Phiên hết hạn / mất mạng — vẫn đăng xuất trên máy.
      } finally {
        await wipe?.().catch(() => undefined);
        await clearSession();
        toGuest();
      }
    },
    [toGuest],
  );

  const logoutAll = useCallback(
    async (wipe?: () => Promise<void>) => {
      const refreshToken = await readRefreshToken();
      await apiFetch('/api/v1/auth/logout-all', {
        method: 'POST',
        body: refreshToken ? { refreshToken } : undefined,
      });
      await unregisterPushToken();
      await wipe?.().catch(() => undefined);
      await clearSession();
      toGuest();
    },
    [toGuest],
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
    async (password: string, wipe?: () => Promise<void>) => {
      await apiFetch('/api/v1/auth/me', { method: 'DELETE', body: { password } });
      await wipe?.().catch(() => undefined);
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
      pendingEmail,
      verifyEmail,
      cancelVerify,
      logout,
      logoutAll,
      setVerifiedUser,
      updateProfile,
      deleteAccount,
      retry: () => setAttempt((n) => n + 1),
    }),
    [
      status,
      user,
      login,
      register,
      pendingEmail,
      verifyEmail,
      cancelVerify,
      logout,
      logoutAll,
      setVerifiedUser,
      updateProfile,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.');
  return ctx;
}
