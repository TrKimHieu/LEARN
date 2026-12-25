import { router } from 'expo-router';
import { useState } from 'react';
import { InlineError, MenuGroup, MenuItem, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ProfileCard } from '@/features/auth/components/profile-card';
import { CrashTools } from '@/features/diagnostics/crash-tools';
import { useEndSession } from '@/features/auth/use-end-session';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';

export default function AccountScreen() {
  const { logoutAll } = useAuth();
  const endSession = useEndSession();
  const [error, setError] = useState<string | null>(null);

  // Đăng xuất mọi thiết bị: xác nhận hai nhịp — cùng mẫu với "Xoá bài học".
  async function confirmLogoutAll() {
    const ok = await confirmAction({
      title: 'Đăng xuất mọi thiết bị?',
      message: 'Mọi trình duyệt và điện thoại, kể cả máy này, sẽ phải đăng nhập lại.',
      confirmLabel: 'Đăng xuất hết',
      cancelLabel: 'Không',
    });
    if (!ok) return;
    setError(null);
    await endSession(logoutAll).catch((e) =>
      setError(errorText(e, 'Chưa đăng xuất được, vui lòng thử lại.')),
    );
  }

  return (
    <Screen width="reading">
      <ProfileCard />
      <MenuGroup>
        <MenuItem
          icon="shield"
          label="Đổi mật khẩu"
          onPress={() => router.push(routes.changePassword)}
        />
        <MenuItem
          icon="prohibit"
          label="Người đã chặn"
          onPress={() => router.push(routes.blocked)}
        />
        <MenuItem
          icon="logout"
          label="Đăng xuất mọi thiết bị"
          onPress={() => void confirmLogoutAll()}
        />
        <MenuItem
          icon="trash"
          label="Xoá tài khoản"
          tone="bad"
          onPress={() => router.push(routes.deleteAccount)}
        />
      </MenuGroup>
      {error && <InlineError>{error}</InlineError>}
      <CrashTools />
    </Screen>
  );
}
