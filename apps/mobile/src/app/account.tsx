import { router } from 'expo-router';
import { Button, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ProfileCard } from '@/features/auth/components/profile-card';
import { CrashTools } from '@/features/diagnostics/crash-tools';
import { useEndSession } from '@/features/auth/use-end-session';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';

export default function AccountScreen() {
  const { logoutAll } = useAuth();
  const endSession = useEndSession();

  // Đăng xuất mọi thiết bị: xác nhận hai nhịp — cùng mẫu với "Xoá bài học".
  async function confirmLogoutAll() {
    const ok = await confirmAction({
      title: 'Đăng xuất mọi thiết bị?',
      message: 'Mọi trình duyệt và điện thoại đang đăng nhập sẽ phải đăng nhập lại.',
      confirmLabel: 'Đăng xuất hết',
      cancelLabel: 'Không',
    });
    if (ok) await endSession(logoutAll);
  }

  return (
    <Screen width="reading">
      <ProfileCard />
      <Button
        label="Đổi mật khẩu"
        variant="secondary"
        onPress={() => router.push(routes.changePassword)}
      />
      <Button
        label="Đăng xuất mọi thiết bị"
        variant="ghost"
        onPress={() => void confirmLogoutAll()}
      />
      <Button
        label="Xoá tài khoản"
        variant="ghost"
        icon="trash"
        onPress={() => router.push(routes.deleteAccount)}
      />
      <CrashTools />
    </Screen>
  );
}
