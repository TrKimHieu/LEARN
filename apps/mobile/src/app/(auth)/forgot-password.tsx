import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { forgotPasswordSchema, resetPasswordWithCodeSchema } from '@/contracts';
import { Button, Field, InlineError, PasswordField, Txt } from '@/components/ui';
import { useForgotPassword, useResetPasswordWithCode } from '@/features/auth/auth-api';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';

/**
 * Quên mật khẩu — FR-AUTH-07 bước 1. Máy chủ trả cùng một câu cho mọi email (không lộ email nào
 * đã đăng ký). Thư có mã 6 số; bước 2 nhập mã + mật khẩu mới ngay trong app.
 */
export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const forgot = useForgotPassword();
  const { error, isPending: submitting } = forgot;

  async function onSubmit() {
    forgot.reset();
    const parsed = forgotPasswordSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setFieldError('Email không hợp lệ.');
      return;
    }
    setFieldError(null);
    try {
      await forgot.mutateAsync(parsed.data);
      setSubmitted(true);
    } catch {
      // Lỗi hiển thị qua `forgot.error`.
    }
  }

  if (submitted) {
    return <ResetWithCode email={email.trim()} onResend={() => setSubmitted(false)} />;
  }

  return (
    <AuthShell
      title="Quên mật khẩu"
      description="Nhập email bạn đã dùng để đăng ký, chúng tôi sẽ gửi mã đặt lại mật khẩu."
    >
      <View style={{ gap: space.lg }}>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={fieldError ?? undefined}
          placeholder="ban@vidu.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={() => void onSubmit()}
        />
        {Boolean(error) && (
          <InlineError>{errorText(error, 'Không gửi được yêu cầu, vui lòng thử lại.')}</InlineError>
        )}
        <Button
          label={submitting ? 'Đang gửi…' : 'Gửi mã đặt lại'}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
        <AuthLink
          lead="Nhớ ra mật khẩu rồi?"
          label="Đăng nhập"
          onPress={() => router.replace('/login')}
        />
      </View>
    </AuthShell>
  );
}

/** Bước 2: nhập mã trong thư + mật khẩu mới. Xong thì mọi phiên cũ bị đăng xuất, quay về đăng nhập. */
function ResetWithCode({ email, onResend }: { email: string; onResend: () => void }) {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const reset = useResetPasswordWithCode();

  async function onSubmit() {
    reset.reset();
    const parsed = resetPasswordWithCodeSchema.safeParse({
      email,
      code: code.trim(),
      newPassword: password,
    });
    if (!parsed.success) {
      setFieldError(code.trim().length !== 6 ? 'Mã gồm 6 chữ số.' : 'Mật khẩu mới cần 8–72 ký tự.');
      return;
    }
    setFieldError(null);
    try {
      await reset.mutateAsync(parsed.data);
      setDone(true);
    } catch {
      // Lỗi hiển thị qua `reset.error`.
    }
  }

  if (done) {
    return (
      <AuthShell
        title="Đã đặt lại mật khẩu"
        description="Đăng nhập bằng mật khẩu mới. Các thiết bị khác đã bị đăng xuất."
      >
        <Button label="Đăng nhập" size="lg" fullWidth onPress={() => router.replace('/login')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Nhập mã đặt lại"
      description={`Nếu ${email} có tài khoản LEARN, thư chứa mã 6 số vừa được gửi tới đó. Mã hết hạn sau 30 phút.`}
    >
      <View style={{ gap: space.lg }}>
        <Field
          label="Mã trong thư"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          placeholder="123456"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
        <PasswordField
          label="Mật khẩu mới"
          value={password}
          onChangeText={setPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void onSubmit()}
        />
        {fieldError && <InlineError>{fieldError}</InlineError>}
        {Boolean(reset.error) && (
          <InlineError>
            {errorText(reset.error, 'Chưa đặt lại được mật khẩu, vui lòng thử lại.')}
          </InlineError>
        )}
        <Button
          label="Đặt mật khẩu mới"
          size="lg"
          fullWidth
          loading={reset.isPending}
          onPress={() => void onSubmit()}
        />
        <Txt variant="small" tone="subtle">
          Không thấy thư? Xem thư mục Spam, hoặc{' '}
          <Txt
            variant="smallStrong"
            accessibilityRole="link"
            onPress={onResend}
            style={{ textDecorationLine: 'underline' }}
          >
            gửi lại
          </Txt>
          .
        </Txt>
      </View>
    </AuthShell>
  );
}
