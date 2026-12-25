import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { loginSchema } from '@/contracts';
import { Button, Field, PasswordField } from '@/components/ui';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { useAuth } from '@/features/auth/auth-context';
import { errorText } from '@/lib/api-client';
import { authMessage, emailError, fieldErrorsFrom } from '@/lib/form-errors';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

const FIELDS = ['email', 'password'] as const;
type FieldName = (typeof FIELDS)[number];

export default function LoginScreen() {
  const { login } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const refs = {
    email: useRef<TextInputInstance>(null),
    password: useRef<TextInputInstance>(null),
  };

  /** Đang sửa ô nào thì bỏ lỗi của ô đó. */
  const clearError = (field: FieldName) => setFieldError((e) => ({ ...e, [field]: undefined }));

  async function onSubmit() {
    setError(null);
    const parsed = loginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      const errors = fieldErrorsFrom(parsed.error, FIELDS, (field, message) =>
        field === 'email' ? emailError(email) : authMessage(field, message),
      );
      setFieldError(errors);
      // Đưa con trỏ về ô sai đầu tiên theo thứ tự trên form.
      const first = FIELDS.find((f) => errors[f]);
      if (first) refs[first].current?.focus();
      return;
    }
    setFieldError({});
    setSubmitting(true);
    try {
      // Stack.Protected tự chuyển vào app khi trạng thái thành `authed`.
      await login(parsed.data);
    } catch (err) {
      setError(errorText(err, tr('Không kết nối được máy chủ, vui lòng thử lại.')));
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title={tr('Chào mừng trở lại')}
      links={
        <AuthLink
          lead={tr('Chưa có tài khoản?')}
          label={tr('Đăng ký')}
          onPress={() => router.replace({ pathname: '/register', params: { email: email.trim() } })}
        />
      }
      error={error}
      action={
        <Button
          label={submitting ? tr('Đang đăng nhập…') : tr('Đăng nhập')}
          iconRight={submitting ? undefined : 'arrow-right'}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          ref={refs.email}
          label={tr('Email')}
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            clearError('email');
          }}
          error={fieldError.email}
          placeholder={tr('ban@vidu.com')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => refs.password.current?.focus()}
        />
        <PasswordField
          ref={refs.password}
          label={tr('Mật khẩu')}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clearError('password');
          }}
          error={fieldError.password}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => void onSubmit()}
        />
        <View style={{ alignSelf: 'flex-end' }}>
          <AuthLink
            label={tr('Quên mật khẩu?')}
            onPress={() =>
              router.push({ pathname: '/forgot-password', params: { email: email.trim() } })
            }
          />
        </View>
      </View>
    </AuthShell>
  );
}
