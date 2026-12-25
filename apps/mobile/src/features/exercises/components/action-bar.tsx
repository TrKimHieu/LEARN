import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { SlideIn } from '@/components/motion';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Thanh hành động dưới đáy màn, đứng sau `Screen` trong cùng khung `flex: 1`. Không đè lên khung
 * cuộn: đè thì hệ thống tưởng ô nhập phía sau vẫn hiện và không cuộn nó lên khi mở bàn phím.
 * `tone`: bảng kết quả đúng/sai, trượt lên từ đáy.
 */
export function ActionBar({
  children,
  tone,
  inTabs = false,
}: {
  children: React.ReactNode;
  tone?: 'ok' | 'bad';
  /** Đứng ngay trên thanh tab: thanh tab đã chừa vạch home. Màn rộng dùng rail bên cạnh nên vẫn phải tự chừa. */
  inTabs?: boolean;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  return (
    <SlideIn key={tone ?? 'idle'} y={tone ? 80 : 0} fade={false}>
      <View
        style={[
          styles.bar,
          tone && styles.sheet,
          {
            backgroundColor: tone === 'ok' ? p.okSoft : tone === 'bad' ? p.badSoft : p.panel,
            borderColor: p.line,
            paddingBottom:
              (inTabs && layout.windowClass === 'compact' ? 0 : insets.bottom) + space.sm,
            paddingLeft: insets.left + layout.gutter,
            paddingRight: insets.right + layout.gutter,
          },
        ]}
      >
        <View style={styles.inner}>{children}</View>
      </View>
    </SlideIn>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  sheet: {
    paddingTop: space.lg,
    borderTopWidth: 0,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    width: '100%',
    maxWidth: contentWidth.reading,
  },
});
