import { StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { useIsOnline } from '@/lib/offline/network';
import { useServerDisconnected } from '@/lib/server-connection';
import { Icon } from './ui/icon';
import { Txt } from './ui/text';

/** Viên nhỏ báo mất mạng hoặc không tới được máy chủ. */
export function OfflinePill() {
  const p = usePalette();
  const online = useIsOnline();
  const disconnected = useServerDisconnected();
  if (online && !disconnected) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.pill, { backgroundColor: p.muted, borderColor: p.lineStrong }]}
    >
      <Icon name="alert" size={14} color={p.fgMuted} />
      <Txt variant="caption" tone="muted">
        {online ? 'Mất kết nối máy chủ' : 'Offline'}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});
