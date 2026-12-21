import { Tabs } from 'expo-router';
import { Pressable, type PressableProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt } from '@/components/ui';
import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { HIDDEN_TABS, TABS } from '@/features/navigation/tabs';
import { tabBarOptionsFor } from '@/features/navigation/tab-bar-options';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';

/** Thanh tab: Học · Khoá · Ôn · Thẻ · Tiến độ (`features/navigation/tabs.ts`). Hồ sơ, cài đặt mở từ avatar ở tab Học. */
export default function TabsLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const dueCards = useDueCardCount().data ?? 0;
  return (
    <>
      <Tabs
        // Back trên Android quay về tab vừa xem, không nhảy thẳng về tab đầu (bài giảng §4.3.2).
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: p.primary,
          tabBarInactiveTintColor: p.fgSubtle,
          ...tabBarOptionsFor(layout, insets, p),
          sceneStyle: { backgroundColor: p.app },
          tabBarButton: TabButton,
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              // Số thẻ đến hạn hiện ở tab Ôn; tab Thẻ chỉ để quản lý bộ thẻ.
              ...(t.name === 'practice' && dueCards > 0
                ? {
                    tabBarBadge: dueCards > 99 ? '99+' : dueCards,
                    tabBarBadgeStyle: { backgroundColor: p.primary, color: p.primaryFg },
                  }
                : {}),
              // Nhãn mặc định bị ép cao ~11px, cắt chân chữ tiếng Việt ("g", "q") của Hanken Grotesk.
              tabBarLabel: ({ color }) => (
                <Txt
                  variant="caption"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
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
  return (
    <Pressable
      {...rest}
      style={(s) => [
        typeof style === 'function' ? style(s) : style,
        { opacity: s.pressed ? 0.6 : 1 },
      ]}
    />
  );
}
