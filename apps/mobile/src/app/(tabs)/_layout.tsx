import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';
import { directionSign } from '@/i18n/direction';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useRailInsets, useSafeAreaInsets } from '@/lib/insets';
import { Icon, Txt } from '@/components/ui';
import { useReviewTotal } from '@/features/reviews/use-review-total';
import { HIDDEN_TABS, TABS } from '@/features/navigation/tabs';
import { tabBarOptionsFor } from '@/features/navigation/tab-bar-options';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';

/** Thanh tab: Học · Khoá · Ôn · Thẻ · Tiến độ · Hồ sơ (`features/navigation/tabs.ts`). */
export default function TabsLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { rail, scene } = useRailInsets();
  const hasRail = layout.windowClass !== 'compact';
  const toReview = useReviewTotal();
  return (
    <>
      <Tabs
        // Back trên Android quay về tab vừa xem, không nhảy thẳng về tab đầu (bài giảng §4.3.2).
        backBehavior="history"
        screenLayout={({ children }) =>
          hasRail ? (
            <SafeAreaInsetsContext.Provider value={scene}>
              {children}
            </SafeAreaInsetsContext.Provider>
          ) : (
            <>{children}</>
          )
        }
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: p.primary,
          tabBarInactiveTintColor: p.fgSubtle,
          ...tabBarOptionsFor(layout, hasRail ? rail : insets, p),
          sceneStyle: { backgroundColor: p.app },
          tabBarButton: TabButton,
          // Điện thoại xoay ngang: sáu tab chia đều chiều cao, không tab nào rơi khỏi màn.
          ...(layout.shortHeight && { tabBarItemStyle: styles.shortItem }),
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              // Cùng con số với "Hôm nay cần ôn" trong tab.
              ...(t.name === 'practice' && toReview > 0
                ? {
                    tabBarBadge: toReview > 99 ? '99+' : toReview,
                    // Đẩy ra góc: mặc định huy hiệu đè gần kín icon.
                    tabBarBadgeStyle: {
                      backgroundColor: p.primary,
                      color: p.primaryFg,
                      minWidth: 17,
                      height: 17,
                      fontSize: 10,
                      lineHeight: 16,
                      transform: [{ translateX: 8 * directionSign }, { translateY: -3 }],
                    },
                  }
                : {}),
              // Nhãn mặc định bị ép cao ~11px, cắt chân chữ tiếng Việt ("g", "q") của Hanken Grotesk.
              tabBarLabel: ({ color }) => (
                <Txt
                  variant="caption"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                  style={{ color: String(color), flexShrink: 0 }}
                >
                  {t.title}
                </Txt>
              ),
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  name={t.icon}
                  size={24}
                  color={String(color)}
                  weight={focused ? 'fill' : 'regular'}
                />
              ),
            }}
          />
        ))}
        {HIDDEN_TABS.map((name) => (
          <Tabs.Screen key={name} name={name} options={{ href: null }} />
        ))}
      </Tabs>
    </>
  );
}

/** Nút tab mặc định trên Android có gợn tròn tràn khỏi ô (`borderless`); bỏ gợn, chỉ mờ nhẹ khi bấm. */
function TabButton({ style, ...props }: PressableProps & { href?: string }) {
  // Bỏ `android_ripple` thanh tab truyền vào: spread nguyên thì Pressable vẫn vẽ gợn tròn.
  const { href: _href, android_ripple: _ripple, ...rest } = props;
  const { shortHeight } = useLayout();
  return (
    <Pressable
      {...rest}
      style={(s) => [
        typeof style === 'function' ? style(s) : style,
        shortHeight && styles.shortButton,
        { opacity: s.pressed ? 0.6 : 1 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  shortItem: { flex: 1, maxHeight: 64, marginVertical: 0 },
  shortButton: { flex: 1, paddingVertical: 0, justifyContent: 'center' },
});
