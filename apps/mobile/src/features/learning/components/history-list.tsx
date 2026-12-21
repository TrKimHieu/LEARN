import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { HistoryPage } from '@/contracts';
import { Badge, Card, Divider, Icon, Txt } from '@/components/ui';
import { relativeTime } from '@/lib/format';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';

/** Các lần làm bài, chạm để mở lại bài học. Dùng ở tab Tiến độ và màn Lịch sử. */
export function HistoryList({ items }: { items: HistoryPage['items'] }) {
  return (
    <Card padded={false}>
      {items.map((item, i) => (
        <View key={item.id}>
          {i > 0 && <Divider />}
          <Card
            padded={false}
            style={styles.row}
            onPress={() => router.push(routes.lesson(item.courseId, item.lessonId))}
            accessibilityLabel={`${item.lessonTitle}, ${item.score} trên ${item.maxScore} điểm, ${item.passed ? 'đạt' : 'chưa đạt'}`}
          >
            <Icon name={item.passed ? 'circle-check' : 'retry'} size={20} filled={item.passed} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="smallStrong" numberOfLines={1}>
                {item.lessonTitle}
              </Txt>
              <Txt variant="caption" tone="subtle" numberOfLines={1}>
                {item.courseTitle}
                {item.exerciseTitle ? ` · ${item.exerciseTitle}` : ''} ·{' '}
                {relativeTime(item.createdAt)}
              </Txt>
            </View>
            {/* Ngưỡng đạt của từng bài tập do server tính — không tự suy từ phần trăm. */}
            <Badge
              label={`${item.score}/${item.maxScore}`}
              tone={item.passed ? 'neutral' : 'outline'}
            />
          </Card>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderWidth: 0,
    borderRadius: 0,
  },
});
