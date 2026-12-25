import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { HistoryPage } from '@/contracts';
import { Badge, Card, Icon, Txt } from '@/components/ui';
import { relativeTime } from '@/lib/format';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Một lần làm bài, chạm để mở lại bài học. */
export function HistoryRow({ item }: { item: HistoryPage['items'][number] }) {
  const p = usePalette();
  return (
    <Card
      padded={false}
      style={styles.row}
      onPress={() => router.push(routes.lesson(item.courseId, item.lessonId))}
      accessibilityLabel={`${item.lessonTitle}, ${tr('{0} trên {1} điểm', item.score, item.maxScore)}, ${item.passed ? tr('đạt') : tr('chưa đạt')}`}
    >
      {/* Chưa đạt ghi bằng chữ: mũi tên vòng trông như nút làm lại. */}
      <View style={{ width: 20 }}>
        {item.passed && <Icon name="circle-check" size={20} filled color={p.ok} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="smallStrong" numberOfLines={2}>
          {item.lessonTitle}
        </Txt>
        <Txt variant="caption" tone="subtle" numberOfLines={2}>
          {/* Tên khoá đứng cuối: phần bị cắt không phải là kết quả hay ngày. */}
          {`${item.passed ? '' : `${tr('Chưa đạt')} · `}${relativeTime(item.createdAt)} · ${item.courseTitle}`}
        </Txt>
      </View>
      {/* Ngưỡng đạt của từng bài tập do server tính — không tự suy từ phần trăm. */}
      <Badge label={`${item.score}/${item.maxScore}`} tone={item.passed ? 'neutral' : 'outline'} />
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
