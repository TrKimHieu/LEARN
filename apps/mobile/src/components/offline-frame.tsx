import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from '@/lib/insets';
import { useKeyboardOpen } from '@/components/keyboard-frame';
import { useOffline } from '@/features/offline/offline-provider';
import { useIsOnline } from '@/lib/offline/network';
import { useServerDisconnected } from '@/lib/server-connection';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { Icon } from './ui/icon';
import { Txt } from './ui/text';
import { tr } from '@/i18n';

/**
 * Dải báo mất mạng dưới đáy app. Chiếm chỗ thật nên không đè lên nút nào; lề dưới của máy do dải giữ,
 * các màn bên trong nhận lề 0.
 */
export function OfflineFrame({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const online = useIsOnline();
  const disconnected = useServerDisconnected();
  const { pendingCount } = useOffline();
  const typing = useKeyboardOpen();
  const visible = (!online || disconnected) && !typing;
  const state = online ? tr('Mất kết nối máy chủ') : tr('Mất mạng');
  return (
    <View style={{ flex: 1 }}>
      <SafeAreaInsetsContext.Provider value={visible ? { ...insets, bottom: 0 } : insets}>
        <View style={{ flex: 1 }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
      {visible && (
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.bar,
            { backgroundColor: p.muted, paddingBottom: Math.max(insets.bottom, space.xs) },
          ]}
        >
          <Icon name="alert" size={14} color={p.fgMuted} />
          <Txt variant="caption" tone="muted">
            {pendingCount > 0 ? tr('{0} · {1} thao tác chờ gửi', state, pendingCount) : state}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingTop: space.xs,
    paddingHorizontal: space.md,
  },
});
