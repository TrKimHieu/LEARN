import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { resetPasswordSchema } from '@/contracts';
import { Mascot } from '@/components/mascot';
import { Button, PasswordField } from '@/components/ui';
import { useResetPassword } from '@/features/auth/auth-api';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';

/**
 * Đặt mật khẩu mới — FR-AUTH-07 bước 2, port của `apps/web/src/features/auth/reset-password-view.tsx`.
 *
 * Mở qua `learn://reset-password?token=…` — trang đặt lại mật khẩu của web đưa link này khi được mở
 * trên điện thoại. Trong Expo Go scheme `learn://` không chạy, người dùng đặt lại trên trang web.
 */
export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [done, setDone] = useState(false);
  const reset = useResetPassword();
  const { error, isPending: submitting } = reset;

  const valid = resetPasswordSchema.shape.token.safeParse(token ?? '').success;

  async function onSubmit() {
    reset.reset();
    const problem =
      password.length < 8
        ? 'Mật khẩu cần ít nhất 8 ký tự.'
        : password.length > 72
          ? 'Mật khẩu tối đa 72 ký tự.'
          : undefined;
    setFieldError(problem);
    if (problem) return;

    const parsed = resetPasswordSchema.safeParse({ token, newPassword: password });
    if (!parsed.success) return;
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
        title="Đã đặt mật khẩu mới"
        description="Các thiết bị khác đã đăng xuất."
        action={
          <Button
            label="Đăng nhập"
            iconRight="arrow-right"
            size="lg"
            fullWidth
            onPress={() => router.replace('/login')}
          />
        }
      />
    );
  }

  if (!valid) {
    return (
      <AuthShell
        title="Đường dẫn không đầy đủ"
        description="Hãy mở lại đường dẫn trong thư, hoặc xin mã mới."
        action={
          <Button
            label="Xin mã mới"
            size="lg"
            fullWidth
            onPress={() => router.replace('/forgot-password')}
          />
        }
      >
        <Mascot state="confused" size={72} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Đặt mật khẩu mới"
      links={
        <>
          {Boolean(error) && (
            <AuthLink label="Xin mã mới" onPress={() => router.replace('/forgot-password')} />
          )}
          <AuthLink
            lead="Nhớ ra mật khẩu rồi?"
            label="Đăng nhập"
            onPress={() => router.replace('/login')}
          />
        </>
      }
      error={error ? errorText(error, 'Không đặt lại được mật khẩu, vui lòng thử lại.') : null}
      action={
        <Button
          label={submitting ? 'Đang lưu…' : 'Đặt mật khẩu mới'}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <PasswordField
          label="Mật khẩu mới"
          hint="Ít nhất 8 ký tự."
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setFieldError(undefined);
          }}
          error={fieldError}
          autoFocus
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
