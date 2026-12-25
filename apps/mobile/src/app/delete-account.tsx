import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, InlineError, PasswordField, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useOffline } from '@/features/offline/offline-provider';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { ApiClientError, errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Xoá tài khoản — App Store và Google Play bắt buộc có trong app. */
export default function DeleteAccountScreen() {
  const { deleteAccount } = useAuth();
  const { discard } = useOffline();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function run() {
    setPending(true);
    try {
      await deleteAccount(password, discard);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) setError(tr('Mật khẩu không đúng.'));
      else setFailure(err);
      setPending(false);
    }
  }

  function onSubmit() {
    setError(null);
    setFailure(null);
    if (!password) {
      setError(tr('Nhập mật khẩu để xác nhận.'));
      return;
    }
    Alert.alert(
      tr('Xoá tài khoản vĩnh viễn?'),
      tr(
        'Khoá học, bộ thẻ, tiến độ và credit còn lại sẽ bị xoá, mọi thiết bị bị đăng xuất. Không thể hoàn tác.',
      ),
      [
        { text: tr('Huỷ'), style: 'cancel' },
        { text: tr('Xoá tài khoản'), style: 'destructive', onPress: () => void run() },
      ],
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen width="reading">
        <View style={{ gap: space.lg }}>
          <PasswordField
            label={tr('Nhập mật khẩu để xác nhận')}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setError(null);
            }}
            error={error ?? undefined}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
          />
          {Boolean(failure) && (
            <InlineError>
              {errorText(failure, tr('Chưa xoá được tài khoản, vui lòng thử lại.'))}
            </InlineError>
          )}
        </View>
      </Screen>
      <ActionBar>
        <Button
          label={tr('Xoá tài khoản')}
          icon="trash"
          variant="danger"
          size="lg"
          style={{ flex: 1 }}
          loading={pending}
          onPress={onSubmit}
        />
      </ActionBar>
    </View>
  );
}
