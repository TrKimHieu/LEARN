'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { RegisterInput, LoginInput, RegisterResponse, UserPublic } from '@learn/contracts';
import { apiFetch, refreshAccessToken, setAccessToken } from '@/lib/api-client';
import { track } from '@/lib/analytics';

export type AuthStatus = 'loading' | 'authed' | 'guest';

export interface AuthContextValue {
  status: AuthStatus;
  user: UserPublic | null;
  login: (input: LoginInput) => Promise<void>;
  /** Tạo tài khoản, chưa đăng nhập: bước tiếp theo là `verifyEmail` với mã OTP trong thư. */
  register: (input: RegisterInput) => Promise<void>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Email đang chờ xác minh, giữ trong sessionStorage thay vì query string để email không lọt vào
 * URL (lịch sử trình duyệt, analytics, log máy chủ).
 */
const PENDING_EMAIL_KEY = 'learn.pendingVerifyEmail';
export const rememberPendingEmail = (email: string) =>
  sessionStorage.setItem(PENDING_EMAIL_KEY, email);
export const pendingEmail = () => sessionStorage.getItem(PENDING_EMAIL_KEY);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserPublic | null>(null);

  /** Khởi động app → thử refresh để lấy access token + hồ sơ (cookie httpOnly). */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await refreshAccessToken();
      if (cancelled) return;
      if (!ok) {
        setStatus('guest');
        return;
      }
      try {
        const data = await apiFetch<{ user: UserPublic }>('/api/v1/auth/me');
        setUser(data.user);
        setStatus('authed');
      } catch {
        if (cancelled) return;
        setAccessToken(null);
        setUser(null);
        setStatus('guest');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const data = await apiFetch<{ user: UserPublic; accessToken: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: input,
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
    setStatus('authed');
    track('login');
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await apiFetch<RegisterResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: input,
    });
    rememberPendingEmail(data.user.email);
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const data = await apiFetch<{ user: UserPublic; accessToken: string }>(
      '/api/v1/auth/verify-email',
      { method: 'POST', body: { email, code } },
    );
    sessionStorage.removeItem(PENDING_EMAIL_KEY);
    setAccessToken(data.accessToken);
    setUser(data.user);
    setStatus('authed');
    track('sign_up');
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // phiên hết hạn/mất mạng — vẫn đăng xuất ở client
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus('guest');
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await apiFetch('/api/v1/auth/logout-all', { method: 'POST' });
    } catch {
      // tương tự logout
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus('guest');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, verifyEmail, logout, logoutAll }),
    [status, user, login, register, verifyEmail, logout, logoutAll],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>.');
  return ctx;
}
