import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { verifyEmailSchema } from '@/contracts';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { ResendCode } from '@/features/auth/components/resend-code';
import { apiFetch, errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Sau đăng ký (hoặc tài khoản cũ chưa xác minh): nhập mã 6 số máy chủ gửi qua email. */
export default function VerifyEmailScreen() {
  const { user, pendingEmail, verifyEmail, cancelVerify, logout } = useAuth();
  const email = pendingEmail ?? user?.email ?? '';
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function onVerify(value: string) {
    if (pending) return;
    setFailure(null);
    const parsed = verifyEmailSchema.safeParse({ email, code: value });
    if (!parsed.success) {
      setFieldError(tr('Mã gồm 6 chữ số.'));
      return;
    }
    setPending(true);
    try {
      // Đúng mã → có phiên, Stack.Protected tự chuyển vào app.
      await verifyEmail(parsed.data.code);
    } catch (err) {
      setFailure(err);
    } finally {
      setPending(false);
    }
  }

  /** Bỏ email này, về thẳng màn đăng ký để gõ lại. */
  function onOtherEmail() {
    cancelVerify();
    // Chờ một nhịp: `Stack` còn đang đổi bộ màn theo guard, đi ngay thì lệnh bị bỏ.
    setTimeout(() => router.replace('/register'), 0);
  }

  return (
    <AuthShell
      title={tr('Xác minh email')}
      description={
        email
          ? tr('Nhập mã 6 số đã gửi tới {0}.', email)
          : tr('Nhập mã 6 số đã gửi tới email của bạn.')
      }
      links={
        <>
          <ResendCode
            onResend={() =>
              apiFetch('/api/v1/auth/verify-email/send', { method: 'POST', body: { email } })
            }
          />
          {pendingEmail ? (
            <AuthLink lead="Sai email?" label={tr('Dùng email khác')} onPress={onOtherEmail} />
          ) : (
            <AuthLink lead="Sai email?" label={tr('Đăng xuất')} onPress={() => void logout()} />
          )}
        </>
      }
      error={failure ? errorText(failure, tr('Chưa xác minh được, vui lòng thử lại.')) : null}
      action={
        <Button
          label={pending ? tr('Đang xác minh…') : tr('Xác minh')}
          size="lg"
          fullWidth
          loading={pending}
          onPress={() => void onVerify(code)}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          label={tr('Mã xác minh')}
          value={code}
          onChangeText={(v) => {
            const next = v.replace(/\D/g, '').slice(0, 6);
            setCode(next);
            setFieldError(null);
            // Đủ 6 số (gõ, dán hay điền từ thư) là gửi luôn.
            if (next.length === 6 && next !== code) void onVerify(next);
          }}
          error={fieldError ?? undefined}
          autoFocus
          placeholder="123456"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => void onVerify(code)}
        />
      </View>
    </AuthShell>
  );
}
