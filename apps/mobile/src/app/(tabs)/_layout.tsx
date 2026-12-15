import { Tabs } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt } from '@/components/ui';
import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { CreateSheet } from '@/features/navigation/create-sheet';
import { HIDDEN_TABS, TABS } from '@/features/navigation/tabs';
import { tabBarOptionsFor } from '@/features/navigation/tab-bar-options';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';

/** Thanh tab G6: Học · Ôn tập · ＋ Tạo · Thẻ · Tôi (`features/navigation/tabs.ts`). Cài đặt và Quản trị vẫn mở từ nút tài khoản ở màn Học (G6 PR 5 chuyển sang tab Tôi). */
export default function TabsLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const dueCards = useDueCardCount().data ?? 0;
  const [creating, setCreating] = useState(false);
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
              // Số thẻ tự tạo đến hạn (W1); câu hỏi bài tập đến hạn nằm trong "Việc hôm nay" ở màn Học.
              ...(t.name === 'decks' && dueCards > 0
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
              tabBarIcon: ({ color, focused }) =>
                t.name === 'create' ? (
                  <View style={[styles.create, { backgroundColor: p.primary }]}>
                    <Icon name="plus" size={22} color={p.primaryFg} />
                  </View>
                ) : (
                  <Icon
                    name={t.icon}
                    size={24}
                    color={String(color)}
                    weight={focused ? 'fill' : 'regular'}
                  />
                ),
              ...(t.name === 'create'
                ? { tabBarAccessibilityLabel: 'Tạo khóa học hoặc bộ thẻ' }
                : {}),
            }}
            // "Tạo" không phải một màn: chạm vào mở bảng chọn, không chuyển tab.
            listeners={
              t.name === 'create'
                ? {
                    tabPress: (e) => {
                      e.preventDefault();
                      setCreating(true);
                    },
                  }
                : undefined
            }
          />
        ))}
        {HIDDEN_TABS.map((name) => (
          <Tabs.Screen key={name} name={name} options={{ href: null }} />
        ))}
      </Tabs>
      <CreateSheet open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  create: {
    width: 40,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
