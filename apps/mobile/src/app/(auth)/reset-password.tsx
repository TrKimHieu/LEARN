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
import { tr } from '@/i18n';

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
        ? tr('Mật khẩu cần ít nhất 8 ký tự.')
        : password.length > 72
          ? tr('Mật khẩu tối đa 72 ký tự.')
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
        title={tr('Đã đặt mật khẩu mới')}
        description={tr('Các thiết bị khác đã đăng xuất.')}
        action={
          <Button
            label={tr('Đăng nhập')}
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
        title={tr('Đường dẫn không đầy đủ')}
        description={tr('Hãy mở lại đường dẫn trong thư, hoặc xin mã mới.')}
        action={
          <Button
            label={tr('Xin mã mới')}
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
      title={tr('Đặt mật khẩu mới')}
      links={
        <>
          {Boolean(error) && (
            <AuthLink label={tr('Xin mã mới')} onPress={() => router.replace('/forgot-password')} />
          )}
          <AuthLink
            lead={tr('Nhớ ra mật khẩu rồi?')}
            label={tr('Đăng nhập')}
            onPress={() => router.replace('/login')}
          />
        </>
      }
      error={error ? errorText(error, tr('Không đặt lại được mật khẩu, vui lòng thử lại.')) : null}
      action={
        <Button
          label={submitting ? tr('Đang lưu…') : tr('Đặt mật khẩu mới')}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <PasswordField
          label={tr('Mật khẩu mới')}
          hint={tr('Ít nhất 8 ký tự.')}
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
