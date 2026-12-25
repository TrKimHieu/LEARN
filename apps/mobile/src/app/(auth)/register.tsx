import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, View, type TextInputInstance } from 'react-native';
import { registerSchema } from '@/contracts';
import { Button, Field, PasswordField, Txt } from '@/components/ui';
import { AuthLink, AuthShell } from '@/features/auth/components/auth-shell';
import { useAuth } from '@/features/auth/auth-context';
import { errorText } from '@/lib/api-client';
import { config } from '@/lib/config';
import { authMessage, emailError, fieldErrorsFrom } from '@/lib/form-errors';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

const FIELDS = ['displayName', 'email', 'password'] as const;
type FieldName = (typeof FIELDS)[number];

/** Câu có hai link ở giữa: cắt tại chỗ đặt link để mỗi ngôn ngữ giữ trật tự từ của mình. */
const agree = tr('Khi tạo tài khoản, bạn đồng ý với {0} và {1}.').split(/\{\d\}/);

export default function RegisterScreen() {
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const refs = {
    displayName: useRef<TextInputInstance>(null),
    email: useRef<TextInputInstance>(null),
    password: useRef<TextInputInstance>(null),
  };

  /** Đang sửa ô nào thì bỏ lỗi của ô đó. */
  const clearError = (field: FieldName) => setFieldError((e) => ({ ...e, [field]: undefined }));

  async function onSubmit() {
    setError(null);
    const parsed = registerSchema.safeParse({
      displayName: displayName.trim(),
      email: email.trim(),
      password,
      locale: 'vi',
    });
    if (!parsed.success) {
      const errors = fieldErrorsFrom(parsed.error, FIELDS, (field, message) =>
        field === 'email' ? emailError(email) : authMessage(field, message),
      );
      setFieldError(errors);
      const first = FIELDS.find((f) => errors[f]);
      if (first) refs[first].current?.focus();
      return;
    }
    setFieldError({});
    setSubmitting(true);
    try {
      await register(parsed.data);
    } catch (err) {
      setError(errorText(err, tr('Không tạo được tài khoản, vui lòng thử lại.')));
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title={tr('Tạo tài khoản')}
      links={
        <AuthLink
          lead={tr('Đã có tài khoản?')}
          label={tr('Đăng nhập')}
          onPress={() => router.replace({ pathname: '/login', params: { email: email.trim() } })}
        />
      }
      error={error}
      action={
        <Button
          label={submitting ? tr('Đang tạo tài khoản…') : tr('Tạo tài khoản')}
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void onSubmit()}
        />
      }
    >
      <View style={{ gap: space.lg }}>
        <Field
          ref={refs.displayName}
          label={tr('Tên hiển thị')}
          value={displayName}
          onChangeText={(v) => {
            setDisplayName(v);
            clearError('displayName');
          }}
          error={fieldError.displayName}
          placeholder={tr('Nguyễn Văn A')}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => refs.email.current?.focus()}
        />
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
          hint={tr('Ít nhất 8 ký tự.')}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clearError('password');
          }}
          error={fieldError.password}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => void onSubmit()}
        />
        <Txt variant="caption" tone="subtle">
          {agree[0]}
          <Txt
            variant="caption"
            accessibilityRole="link"
            style={{ textDecorationLine: 'underline' }}
            onPress={() => void Linking.openURL(`${config.apiUrl}/terms`)}
          >
            {tr('Điều khoản sử dụng')}
          </Txt>
          {agree[1]}
          <Txt
            variant="caption"
            accessibilityRole="link"
            style={{ textDecorationLine: 'underline' }}
            onPress={() => void Linking.openURL(`${config.apiUrl}/privacy`)}
          >
            {tr('Chính sách quyền riêng tư')}
          </Txt>
          {agree[2]}
        </Txt>
      </View>
    </AuthShell>
  );
}
