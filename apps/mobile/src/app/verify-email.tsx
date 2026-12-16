import { useState } from 'react';
import { View } from 'react-native';
import { verifyEmailSchema } from '@/contracts';
import { Button, Field, InlineError, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { apiFetch, errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';

/** Sau đăng ký (hoặc tài khoản cũ chưa xác minh): nhập mã 6 số máy chủ gửi qua email. */
export default function VerifyEmailScreen() {
  const { user, pendingEmail, verifyEmail, cancelVerify, logout } = useAuth();
  const email = pendingEmail ?? user?.email ?? '';
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const [resent, setResent] = useState(false);

  async function onVerify() {
    setFailure(null);
    const parsed = verifyEmailSchema.safeParse({ email, code: code.trim() });
    if (!parsed.success) {
      setFieldError('Mã gồm 6 chữ số.');
      return;
    }
    setFieldError(null);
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

  async function onResend() {
    setFailure(null);
    setResent(false);
    try {
      await apiFetch('/api/v1/auth/verify-email/send', { method: 'POST', body: { email } });
      setResent(true);
    } catch (err) {
      setFailure(err);
    }
  }

  return (
    <AuthShell
      title="Xác minh email"
      description={`Nhập mã 6 số vừa gửi tới ${email || 'email của bạn'}. Mã có hiệu lực 15 phút.`}
    >
      <View style={{ gap: space.lg }}>
        <Field
          label="Mã xác minh"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          error={fieldError ?? undefined}
          placeholder="123456"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="go"
          onSubmitEditing={() => void onVerify()}
        />
        {Boolean(failure) && (
          <InlineError>{errorText(failure, 'Chưa xác minh được, vui lòng thử lại.')}</InlineError>
        )}
        {resent && (
          <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
            Đã gửi mã mới. Xem cả thư mục Spam.
          </Txt>
        )}
        <Button
          label="Xác minh"
          size="lg"
          fullWidth
          loading={pending}
          onPress={() => void onVerify()}
        />
        <AuthLink lead="Không nhận được thư?" label="Gửi lại mã" onPress={() => void onResend()} />
        {pendingEmail ? (
          <AuthLink lead="Sai email?" label="Quay lại" onPress={cancelVerify} />
        ) : (
          <AuthLink lead="Sai email?" label="Đăng xuất" onPress={() => void logout()} />
        )}
      </View>
    </AuthShell>
  );
}
