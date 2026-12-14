import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, PageHeader, Screen, Txt, type IconName } from '@/components/ui';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import type { Href } from 'expo-router';

// G6 PR 4 thay màn này bằng kho lỗi sai + đến hạn.
const ENTRIES: { title: string; hint: string; icon: IconName; href: Href }[] = [
  {
    title: 'Câu hỏi đến hạn',
    hint: 'Ôn lại câu hỏi bài tập theo lịch',
    icon: 'target',
    href: routes.review,
  },
  {
    title: 'Ôn bộ thẻ',
    hint: 'Lật thẻ đến hạn của mọi bộ thẻ',
    icon: 'list',
    href: routes.deckReview(),
  },
];

export default function PracticeTab() {
  const p = usePalette();
  return (
    <Screen>
      <PageHeader title="Ôn tập" />
      <View style={{ gap: space.md }}>
        {ENTRIES.map((e) => (
          <Pressable
            key={e.title}
            onPress={() => router.push(e.href)}
            accessibilityRole="button"
            accessibilityLabel={e.title}
          >
            <Card>
              <View style={styles.row}>
                <Icon name={e.icon} size={24} color={p.primary} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{e.title}</Txt>
                  <Txt variant="small" tone="subtle">
                    {e.hint}
                  </Txt>
                </View>
                <Icon name="chevron-right" size={18} color={p.fgSubtle} />
              </View>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
