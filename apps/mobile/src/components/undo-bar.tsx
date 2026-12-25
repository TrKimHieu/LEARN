import { StyleSheet, View } from 'react-native';
import { Button, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { SlideIn } from './motion';

/** Thanh báo vừa xoá, kèm nút hoàn tác. Đi cùng `useUndoable`. */
export function UndoBar({ label, onUndo }: { label: string; onUndo: () => void }) {
  const p = usePalette();
  return (
    <SlideIn y={24}>
      <View accessibilityLiveRegion="polite" style={[styles.bar, { backgroundColor: p.muted }]}>
        <Txt variant="smallStrong" style={{ flex: 1 }}>
          {label}
        </Txt>
        <Button label="Hoàn tác" variant="ghost" onPress={onUndo} />
      </View>
    </SlideIn>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    paddingLeft: space.md,
    borderRadius: radius.control,
  },
});
