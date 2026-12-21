import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, PageHeader, Screen, Txt, type IconName } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useEndSession } from '@/features/auth/use-end-session';
import { useNotifications } from '@/features/notifications/notifications-api';
import { ReminderToggle } from '@/features/reviews/components/review-entry';
import { useSubscription } from '@/features/settings/subscription-api';
import { config } from '@/lib/config';
import { routes } from '@/lib/routes';
import { APP_VERSION, useServerMeta } from '@/lib/server-meta';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

const PLAN_NAME: Record<string, string> = { FREE: 'Free', PRO: 'Pro', TEAM: 'Team' };

/** Tab Tôi: thông báo, tài khoản, cài đặt. Mỗi hàng mở một màn con. */
export default function MeScreen() {
  const { user, logout } = useAuth();
  const endSession = useEndSession();
  const subscription = useSubscription();
  const unread = useNotifications().data?.unread ?? 0;
  const { meta, contractsDiffer } = useServerMeta();
  const code = subscription.data?.planCode;
  const plan = code ? (PLAN_NAME[code] ?? code) : '…';

  return (
    <Screen width="reading" topInset onRefresh={() => subscription.refetch()}>
      <PageHeader title="Tôi" />
      <Card>
        <View style={{ gap: 2 }}>
          <Txt variant="heading" numberOfLines={1}>
            {user?.displayName}
          </Txt>
          <Txt variant="small" tone="subtle" numberOfLines={1}>
            {user?.email}
          </Txt>
        </View>
      </Card>

      <Card>
        <Row
          icon="bell"
          label="Thông báo"
          note={unread > 0 ? `${unread} chưa đọc` : undefined}
          href={'/notifications' as Href}
        />
        <Row icon="user" label="Tài khoản và bảo mật" href={routes.account} />
      </Card>

      <ReminderToggle />

      <Card>
        <Row icon="eye" label="Giao diện" href={routes.appearance} />
        <Row icon="file" label="Dung lượng" href={routes.storage} />
        <Row icon="star" label={`Gói dịch vụ · ${plan}`} href={routes.pricing} />
        <Row icon="info" label="Điều khoản và quyền riêng tư" href={routes.legal} />
        {/* Server vẫn chặn thật bằng RolesGuard; đây chỉ ẩn lối vào. */}
        {user?.role === 'ADMIN' && <Row icon="shield" label="Quản trị" href={routes.admin} />}
      </Card>

      <Button
        label="Đăng xuất"
        icon="logout"
        variant="secondary"
        fullWidth
        onPress={() => void endSession(logout)}
      />

      <View style={{ gap: 2 }}>
        <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
          {/* Người dùng production không cần biết địa chỉ máy chủ; dev/preview cần để biết đang trỏ đâu. */}
          {config.environment === 'production'
            ? `Ứng dụng ${APP_VERSION}`
            : `Ứng dụng ${APP_VERSION} · Máy chủ ${config.apiUrl}`}
        </Txt>
        {/* Chỉ người phát triển cần biết schema lệch — app và máy chủ build từ hai commit khác nhau của `packages/contracts`. */}
        {__DEV__ && contractsDiffer && meta && (
          <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
            Contracts khác máy chủ ({meta.contractsHash})
          </Txt>
        )}
      </View>
    </Screen>
  );
}

function Row({
  icon,
  label,
  note,
  href,
}: {
  icon: IconName;
  label: string;
  note?: string;
  href: Href;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}, ${note}` : label}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={22} color={p.primary} />
      <Txt variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Txt>
      {note && (
        <Txt variant="small" tone="subtle">
          {note}
        </Txt>
      )}
      <Icon name="chevron-right" size={18} color={p.fgSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
