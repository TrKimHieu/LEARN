import { Redirect, router, Stack } from 'expo-router';
import { View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Đường dẫn không tồn tại (deep link cũ, bài học đã xoá) — như `apps/web/src/app/not-found.tsx`.
 * Khách thì về đăng nhập: `Stack.Protected` đẩy khách sang nhóm `(auth)`, mà nhóm này không có màn
 * index nên URL `/(auth)` rơi vào đây; "Về trang Học" khi đó lại bị chặn và quay vòng.
 */
export default function NotFoundScreen() {
  const p = usePalette();
  const { status } = useAuth();
  if (status === 'guest') return <Redirect href={routes.login} />;
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.md,
        padding: space.xl,
        backgroundColor: p.app,
      }}
    >
      <Stack.Screen options={{ title: tr('Không tìm thấy') }} />
      <Mascot state="confused" size={88} />
      <Txt variant="title" style={{ textAlign: 'center' }}>
        {tr('Không tìm thấy trang này')}
      </Txt>
      <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
        {tr('Đường dẫn có thể đã cũ, hoặc nội dung đã bị xoá.')}
      </Txt>
      <Button label={tr('Về trang Học')} icon="home" onPress={() => router.replace('/')} />
    </View>
  );
}
