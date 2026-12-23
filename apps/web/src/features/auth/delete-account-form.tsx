'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Card, Field, InlineError, PasswordInput, SectionTitle } from '@/components/ui';
import { ApiClientError, apiFetch, errorText } from '@/lib/api-client';
import { useAuth } from './auth-context';

/** Xóa tài khoản trên web (Google Play yêu cầu xóa được không cần app). Cùng API với ứng dụng điện thoại. */
export function DeleteAccountForm() {
  const { logout } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFailure(null);
    if (!password) return setError('Nhập mật khẩu để xác nhận.');
    if (!window.confirm('Xóa vĩnh viễn tài khoản LEARN và credit còn lại? Không thể hoàn tác.')) return;
    setPending(true);
    try {
      await apiFetch('/api/v1/auth/me', { method: 'DELETE', body: { password } });
      await logout();
      router.replace('/login');
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401)
        setError(errorText(err, 'Mật khẩu không đúng.'));
      else setFailure(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <Card id="xoa-tai-khoan" className="scroll-mt-24">
      <SectionTitle>Xóa tài khoản</SectionTitle>
      <p className="text-sm text-fg-subtle">
        Tài khoản bị khóa ngay; email, tên, khóa học, bộ thẻ và link chia sẻ của bạn bị gỡ. Không thể
        hoàn tác.
      </p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-4" noValidate>
        <Field label="Mật khẩu" htmlFor="delete-password" error={error}>
          <PasswordInput
            id="delete-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(undefined);
            }}
            invalid={Boolean(error)}
          />
        </Field>
        {Boolean(failure) && (
          <InlineError>{errorText(failure, 'Chưa xóa được tài khoản, vui lòng thử lại.')}</InlineError>
        )}
        <Button type="submit" variant="danger" loading={pending} className="justify-self-start max-md:h-11">
          Xóa tài khoản
        </Button>
      </form>
    </Card>
  );
}
