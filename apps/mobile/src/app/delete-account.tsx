import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, InlineError, PasswordField, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ApiClientError, errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';

/** Xoá tài khoản — App Store và Google Play bắt buộc có trong app. */
export default function DeleteAccountScreen() {
  const { deleteAccount, testing } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function run() {
    setPending(true);
    try {
      await deleteAccount(password);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) setError('Mật khẩu không đúng.');
      else setFailure(err);
      setPending(false);
    }
  }

  function onSubmit() {
    setError(null);
    setFailure(null);
    if (!password) {
      setError('Nhập mật khẩu để xác nhận.');
      return;
    }
    Alert.alert(
      'Xoá tài khoản vĩnh viễn?',
      'Khoá học, bộ thẻ và tiến độ của bạn sẽ không còn truy cập được. Không thể hoàn tác.',
      [
        { text: 'Huỷ', style: 'cancel' },
        { text: 'Xoá tài khoản', style: 'destructive', onPress: () => void run() },
      ],
    );
  }

  return (
    <Screen width="reading">
      <View style={{ gap: space.lg }}>
        <Txt variant="body">
          Tài khoản sẽ bị xoá cùng toàn bộ khoá học, bộ thẻ và tiến độ học. Bạn sẽ bị đăng xuất trên
          mọi thiết bị. Thao tác này không thể hoàn tác.
        </Txt>
        {testing ? (
          <Txt variant="small" tone="subtle">
            Đang ở chế độ Testing, không có tài khoản thật để xoá.
          </Txt>
        ) : (
          <>
            <PasswordField
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              error={error ?? undefined}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
            {Boolean(failure) && (
              <InlineError>
                {errorText(failure, 'Chưa xoá được tài khoản, vui lòng thử lại.')}
              </InlineError>
            )}
            <Button
              label="Xoá tài khoản"
              icon="trash"
              size="lg"
              fullWidth
              loading={pending}
              onPress={onSubmit}
            />
          </>
        )}
      </View>
    </Screen>
  );
}
