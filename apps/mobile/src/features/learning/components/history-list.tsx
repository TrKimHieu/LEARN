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
            {/* Chưa đạt ghi bằng chữ: mũi tên vòng trông như nút làm lại. */}
            <View style={{ width: 20 }}>
              {item.passed && <Icon name="circle-check" size={20} filled />}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="smallStrong" numberOfLines={2}>
                {item.lessonTitle}
              </Txt>
              <Txt variant="caption" tone="subtle" numberOfLines={1}>
                {/* Ngày đứng đầu: tên khoá dài thì phần bị cắt không phải là ngày. */}
                {relativeTime(item.createdAt)} · {item.courseTitle}
                {item.exerciseTitle ? ` · ${item.exerciseTitle}` : ''}
              </Txt>
            </View>
            {/* Ngưỡng đạt của từng bài tập do server tính — không tự suy từ phần trăm. */}
            <Badge
              label={`${item.passed ? '' : 'Chưa đạt · '}${item.score}/${item.maxScore}`}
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
