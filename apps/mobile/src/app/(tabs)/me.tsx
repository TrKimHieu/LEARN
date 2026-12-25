import { router, type Href } from 'expo-router';
import { Alert, Linking, Pressable, View } from 'react-native';
import { Button, Card, Icon, LinkRow, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { Avatar } from '@/features/auth/components/profile-card';
import { dots } from '@/features/credits/credit-text';
import { useCredits } from '@/features/credits/credits-api';
import { useEndSession } from '@/features/auth/use-end-session';
import { useNotifications } from '@/features/notifications/notifications-api';
import { ReminderToggle } from '@/features/reviews/components/review-entry';
import { SoundToggle } from '@/features/settings/components/sound-toggle';
import { ThemePicker } from '@/features/settings/components/theme-picker';
import { canPinWidget, pinWidget } from '@/features/widget/widget';
import { config } from '@/lib/config';
import { routes } from '@/lib/routes';
import { APP_VERSION, useServerMeta } from '@/lib/server-meta';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { languageName, tr } from '@/i18n';

/** Cùng địa chỉ đã công khai ở trang Quyền riêng tư và Điều khoản của web. */
const SUPPORT_EMAIL = 'trankimhieu0506@gmail.com';

/** Mở thư soạn sẵn; máy không có app thư thì hiện địa chỉ để tự gửi. */
function openHelp() {
  const subject = encodeURIComponent(tr('Trợ giúp LEARN {0}', APP_VERSION));
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() =>
    Alert.alert(tr('Trợ giúp'), tr('Gửi thư tới {0}', SUPPORT_EMAIL)),
  );
}

/** Tab Hồ sơ: thông báo, tài khoản, cài đặt. Mỗi hàng mở một màn con. */
export default function MeScreen() {
  const p = usePalette();
  const { user, logout } = useAuth();
  const endSession = useEndSession();
  const unread = useNotifications().data?.unread ?? 0;
  const credits = useCredits().data;
  const { meta, contractsDiffer } = useServerMeta();

  return (
    <Screen width="reading" topInset>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Hồ sơ {0}', user?.displayName ?? '').trim()}
        onPress={() => router.push(routes.account)}
      >
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar name={user?.displayName} image={user?.avatarImage} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="heading" numberOfLines={1}>
              {user?.displayName}
            </Txt>
            <Txt variant="small" tone="subtle" numberOfLines={1}>
              {user?.email}
            </Txt>
          </View>
          <Icon name="chevron-right" size={18} color={p.fgSubtle} />
        </Card>
      </Pressable>

      <Card>
        <LinkRow
          icon="bell"
          label={tr('Thông báo')}
          note={unread > 0 ? tr('{0} chưa đọc', unread) : undefined}
          onPress={() => router.push('/notifications' as Href)}
        />
        <LinkRow
          icon="coins"
          label={tr('Credit')}
          note={credits ? tr('Còn {0}', dots(credits.balance)) : undefined}
          onPress={() => router.push(routes.credits)}
        />
        <LinkRow icon="bookmark" label={tr('Đã lưu')} onPress={() => router.push(routes.saved)} />
        <ReminderToggle />
        <SoundToggle />
        {canPinWidget() && (
          <LinkRow icon="plus" label={tr('Thêm widget ra màn hình chính')} onPress={pinWidget} />
        )}
      </Card>

      <ThemePicker />

      <Card>
        <LinkRow
          icon="globe"
          label={tr('Ngôn ngữ')}
          note={languageName}
          onPress={() => router.push(routes.language)}
        />
        <LinkRow
          icon="download"
          label={tr('Dung lượng')}
          onPress={() => router.push(routes.storage)}
        />
        <LinkRow icon="help" label={tr('Trợ giúp')} onPress={openHelp} />
        <LinkRow
          icon="file"
          label={tr('Điều khoản sử dụng')}
          onPress={() => void Linking.openURL(`${config.apiUrl}/terms`)}
        />
        <LinkRow
          icon="file"
          label={tr('Chính sách quyền riêng tư')}
          onPress={() => void Linking.openURL(`${config.apiUrl}/privacy`)}
        />
        {/* Server vẫn chặn thật bằng RolesGuard; đây chỉ ẩn lối vào. */}
        {user?.role === 'ADMIN' && (
          <LinkRow icon="shield" label={tr('Quản trị')} onPress={() => router.push(routes.admin)} />
        )}
      </Card>

      <Button
        label={tr('Đăng xuất')}
        icon="logout"
        variant="secondary"
        fullWidth
        onPress={() => void endSession(logout)}
      />

      <View style={{ gap: 2 }}>
        <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
          {/* Người dùng production không cần biết địa chỉ máy chủ; dev/preview cần để biết đang trỏ đâu. */}
          {config.environment === 'production'
            ? tr('Ứng dụng {0}', APP_VERSION)
            : tr('Ứng dụng {0} · Máy chủ {1}', APP_VERSION, config.apiUrl)}
        </Txt>
        {/* Chỉ người phát triển cần biết schema lệch — app và máy chủ build từ hai commit khác nhau của `packages/contracts`. */}
        {__DEV__ && contractsDiffer && meta && (
          <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
            {tr('Contracts khác máy chủ ({0})', meta.contractsHash)}
          </Txt>
        )}
      </View>
    </Screen>
  );
}
