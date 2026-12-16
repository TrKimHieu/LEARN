'use client';

import { Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { verifyEmailSchema } from '@learn/contracts';
import { pendingEmail, useAuth } from '@/features/auth/auth-context';
import { Button, Field, Icon, InlineError, Input } from '@/components/ui';
import { apiFetch, errorText } from '@/lib/api-client';
import { AuthHeading } from './auth-heading';

export function VerifyEmailView() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailForm />
    </Suspense>
  );
}

/** Sau đăng ký (hoặc đăng nhập bằng tài khoản chưa xác minh): nhập mã 6 số gửi qua email. */
function VerifyEmailForm() {
  const { verifyEmail } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get('next');

  const [email, setEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resent, setResent] = useState(false);

  // sessionStorage chỉ có ở trình duyệt; không có email chờ xác minh thì không có gì để làm ở đây.
  useEffect(() => {
    const saved = pendingEmail();
    if (saved) setEmail(saved);
    else router.replace('/register');
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResent(false);
    const parsed = verifyEmailSchema.safeParse({ email, code: code.trim() });
    if (!parsed.success) {
      setFieldError('Mã gồm 6 chữ số.');
      document.getElementById('code')?.focus();
      return;
    }
    setFieldError(null);
    setSubmitting(true);
    try {
      await verifyEmail(parsed.data.email, parsed.data.code);
      router.replace(next || '/dashboard');
      router.refresh();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend() {
    setError(null);
    setResent(false);
    try {
      await apiFetch('/api/v1/auth/verify-email/send', { method: 'POST', body: { email } });
      setResent(true);
    } catch (err) {
      setError(err);
    }
  }

  if (!email) return null;

  return (
    <>
      <AuthHeading
        title="Xác minh email"
        description={`Nhập mã 6 số vừa gửi tới ${email}. Mã có hiệu lực 15 phút.`}
      />
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field label="Mã xác minh" htmlFor="code" error={fieldError ?? undefined}>
          <Input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            maxLength={6}
            required
            invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'code-error' : undefined}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </Field>

        {Boolean(error) && (
          <InlineError>{errorText(error, 'Chưa xác minh được, vui lòng thử lại.')}</InlineError>
        )}
        {resent && (
          <p className="text-sm text-fg-subtle" role="status">
            Đã gửi mã mới. Xem cả thư mục Spam.
          </p>
        )}

        <Button type="submit" fullWidth size="lg" loading={submitting}>
          {submitting ? 'Đang xác minh…' : 'Xác minh'}
          {!submitting && <Icon name="arrow-right" size={18} />}
        </Button>

        <p className="pt-2 text-center text-sm text-fg-subtle">
          Không nhận được mã?{' '}
          <button
            type="button"
            onClick={() => void onResend()}
            className="-my-2 inline-flex min-h-11 cursor-pointer items-center rounded-md font-semibold text-accent underline underline-offset-2 hover:no-underline focus-ring md:my-0 md:min-h-0"
          >
            Gửi lại mã
          </button>
          {' · '}
          <Link
            href="/register"
            className="-my-2 inline-flex min-h-11 items-center rounded-md font-semibold text-accent underline underline-offset-2 hover:no-underline focus-ring md:my-0 md:min-h-0"
          >
            Dùng email khác
          </Link>
        </p>
      </form>
    </>
  );
}
