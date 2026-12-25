import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { forgotPasswordSchema, resetPasswordWithCodeSchema } from '@/contracts';
import { Button, Field, PasswordField } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useForgotPassword, useResetPasswordWithCode } from '@/features/auth/auth-api';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { ResendCode } from '@/features/auth/components/resend-code';
import { errorText } from '@/lib/api-client';
import { emailError } from '@/lib/form-errors';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Quên mật khẩu — FR-AUTH-07 bước 1. Máy chủ trả cùng một câu cho mọi email (không lộ email nào
 * đã đăng ký). Thư có mã 6 số; bước 2 nhập mã + mật khẩu mới ngay trong app.
 */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const forgot = useForgotPassword();
  const { error, isPending: submitting } = forgot;

  async function onSubmit() {
    forgot.reset();
    const parsed = forgotPasswordSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setFieldError(emailError(email));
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
    return (
      <ResetWithCode
        email={email.trim()}
        onResend={() => forgot.mutateAsync({ email: email.trim() })}
        onEditEmail={() => {
          forgot.reset();
          setSubmitted(false);
        }}
      />
    );
  }

  return (
    <AuthShell
      title={tr('Quên mật khẩu')}
      links={
        <AuthLink
          lead={tr('Nhớ ra mật khẩu rồi?')}
          label={tr('Đăng nhập')}
          onPress={() => router.replace({ pathname: '/login', params: { email: email.trim() } })}
        />
      }
      error={error ? errorText(error, tr('Không gửi được yêu cầu, vui lòng thử lại.')) : null}
      action={
        <Button
          label={submitting ? tr('Đang gửi…') : tr('Gửi mã đặt lại')}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          label={tr('Email')}
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setFieldError(null);
          }}
          error={fieldError ?? undefined}
          autoFocus={!email}
          placeholder={tr('ban@vidu.com')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={() => void onSubmit()}
        />
      </View>
    </AuthShell>
  );
}

/** Bước 2: nhập mã trong thư + mật khẩu mới. Xong thì mọi phiên cũ bị đăng xuất, máy này vào luôn. */
function ResetWithCode({
  email,
  onResend,
  onEditEmail,
}: {
  email: string;
  onResend: () => Promise<unknown>;
  onEditEmail: () => void;
}) {
  const { login } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<{ code?: string; password?: string }>({});
  const [entering, setEntering] = useState(false);
  const [done, setDone] = useState(false);
  const codeRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const reset = useResetPasswordWithCode();
  const busy = reset.isPending || entering;

  async function onSubmit() {
    reset.reset();
    const parsed = resetPasswordWithCodeSchema.safeParse({ email, code, newPassword: password });
    if (!parsed.success) {
      const errors = {
        code: code.length === 6 ? undefined : tr('Mã gồm 6 chữ số.'),
        password:
          password.length < 8
            ? tr('Mật khẩu cần ít nhất 8 ký tự.')
            : password.length > 72
              ? tr('Mật khẩu tối đa 72 ký tự.')
              : undefined,
      };
      setFieldError(errors);
      (errors.code ? codeRef : passwordRef).current?.focus();
      return;
    }
    setFieldError({});
    setEntering(true);
    try {
      await reset.mutateAsync(parsed.data);
    } catch {
      // Lỗi hiển thị qua `reset.error`.
      setEntering(false);
      return;
    }
    try {
      // Stack.Protected tự chuyển vào app khi trạng thái thành `authed`.
      await login({ email, password });
    } catch {
      // Mật khẩu đã đổi, chỉ đăng nhập hụt (rớt mạng): để người dùng tự đăng nhập.
      setDone(true);
    }
  }

  if (done) {
    return (
      <AuthShell
        title={tr('Đã đặt lại mật khẩu')}
        description={tr('Đăng nhập bằng mật khẩu mới.')}
        action={
          <Button
            label={tr('Đăng nhập')}
            size="lg"
            fullWidth
            onPress={() => router.replace({ pathname: '/login', params: { email } })}
          />
        }
      />
    );
  }

  return (
    <AuthShell
      title={tr('Nhập mã đặt lại')}
      description={tr('Nếu {0} có tài khoản, mã 6 số đã được gửi tới đó.', email)}
      links={
        <>
          <ResendCode onResend={onResend} />
          <AuthLink lead="Sai email?" label={tr('Sửa email')} onPress={onEditEmail} />
        </>
      }
      error={
        reset.error
          ? errorText(reset.error, tr('Chưa đặt lại được mật khẩu, vui lòng thử lại.'))
          : null
      }
      action={
        <Button
          label={busy ? tr('Đang lưu…') : tr('Đặt mật khẩu mới')}
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          ref={codeRef}
          label={tr('Mã trong thư')}
          value={code}
          onChangeText={(v) => {
            const next = v.replace(/\D/g, '').slice(0, 6);
            setCode(next);
            setFieldError((e) => ({ ...e, code: undefined }));
            // Bàn phím số không có nút "tiếp": đủ mã thì sang ô mật khẩu.
            if (next.length === 6 && code.length < 6) passwordRef.current?.focus();
          }}
          error={fieldError.code}
          autoFocus
          placeholder="123456"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
        <PasswordField
          ref={passwordRef}
          label={tr('Mật khẩu mới')}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setFieldError((e) => ({ ...e, password: undefined }));
          }}
          error={fieldError.password}
          hint={tr('Ít nhất 8 ký tự.')}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => void onSubmit()}
        />
      </View>
    </AuthShell>
  );
}
