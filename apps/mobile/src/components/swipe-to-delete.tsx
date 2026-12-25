import { StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Icon } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { isRTL } from '@/i18n/direction';

/**
 * Vuốt trái một dòng để xoá. Màn dùng phải cho hoàn tác (`useUndoable`) và có lối xoá khác cho trình đọc
 * màn hình.
 */
export function SwipeToDelete({
  onDelete,
  children,
}: {
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const p = usePalette();
  return (
    <Swipeable
      testID="swipe-to-delete"
      rightThreshold={96}
      overshootRight={false}
      dragOffsetFromRight={-12}
      animationOptions={{ duration: 280, dampingRatio: 1 }}
      onSwipeableOpen={onDelete}
      renderRightActions={() => (
        <View style={[styles.action, { backgroundColor: p.badSoft }]}>
          <Icon name="trash" size={22} color={p.bad} />
        </View>
      )}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  action: {
    width: '100%',
    // Vuốt vẫn theo chiều vật lý, nên thùng rác luôn nằm ở mép phải của máy.
    alignItems: isRTL ? 'flex-start' : 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.card,
  },
});
