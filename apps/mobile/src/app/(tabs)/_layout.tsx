/** Thanh tab: Học · Ôn · Thẻ · Tiến độ (`features/navigation/tabs.ts`). Hồ sơ, cài đặt mở từ avatar ở tab Học. */
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt } from '@/components/ui';
import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { HIDDEN_TABS, TABS } from '@/features/navigation/tabs';
import { tabBarOptionsFor } from '@/features/navigation/tab-bar-options';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';

/** Thanh tab G7: Học · Ôn · Thẻ · Tôi (`features/navigation/tabs.ts`). Cài đặt mở từ tab Tôi. */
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
                <Txt variant="caption" style={{ color: String(color), flexShrink: 0 }}>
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
