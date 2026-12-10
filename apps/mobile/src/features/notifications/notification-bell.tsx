import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { IconButton, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { useNotifications } from './notifications-api';

/** Chuông cạnh nút tài khoản: số thông báo chưa đọc, mở màn Thông báo. */
export function NotificationBell() {
  const p = usePalette();
  const unread = useNotifications().data?.unread ?? 0;
  return (
    <View>
      <IconButton
        icon="bell"
        label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        onPress={() => router.push('/notifications' as Href)}
        size={44}
      />
      {unread > 0 && (
        <View pointerEvents="none" style={[styles.dot, { backgroundColor: p.primary }]}>
          <Txt variant="caption" style={{ color: p.primaryFg, fontSize: 10, lineHeight: 14 }}>
            {unread > 9 ? '9+' : String(unread)}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: 'center',
  },
});
