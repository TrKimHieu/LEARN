import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Screen,
  SectionTitle,
  Txt,
  type IconName,
} from '@/components/ui';
import { useCourses } from '@/features/courses/courses-api';
import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { useCoursePath, usePrefs } from '@/features/learning/path/path-api';
import { pickActiveCourse } from '@/features/learning/path/path-logic';
import { crackedLessons } from '@/features/reviews/mistake-logic';
import { useMistakes } from '@/features/reviews/mistakes-api';
import { reviewChain, stepHref } from '@/features/reviews/review-chain';
import { reviewCounts } from '@/features/reviews/review-counts';
import { useTodayPlan } from '@/features/home/use-today-plan';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

const CRACKED_SHOWN = 3;

/**
 * Tab Ôn (G7 §5.4): một nút "Ôn ngay" gộp lỗi sai → câu đến hạn → thẻ đến hạn; bên dưới là từng
 * phần cho ai muốn chọn riêng, và bài đang nứt của khoá đang học.
 */
export default function PracticeTab() {
  const t = useTodayPlan();
  const mistakes = useMistakes();
  const dueCards = useDueCardCount();
  const courses = useCourses();
  const prefs = usePrefs();
  const activeId = pickActiveCourse(
    prefs.data?.activeCourseId ?? null,
    courses.data?.courses ?? [],
  );
  const path = useCoursePath(activeId);
  const mistakeCount = mistakes.data?.items.length ?? 0;
  const cracked = crackedLessons(path.data).slice(0, CRACKED_SHOWN);
  const cardCount = dueCards.data ?? 0;
  const { questions, total } = reviewCounts({
    mistakes: mistakeCount,
    due: t.questionsDue,
    cards: cardCount,
  });
  // Màn "đến hạn" đã ôn cả thẻ; chỉ chạy riêng thẻ khi chưa đọc được hàng đợi.
  const chain = reviewChain({
    mistakes: mistakeCount,
    due: t.questionsDue,
    cards: t.questionsDue > 0 ? 0 : cardCount,
  });

  return (
    <Screen
      topInset
      onRefresh={async () =>
        void (await Promise.all([
          mistakes.refetch(),
          dueCards.refetch(),
          activeId ? path.refetch() : null,
          t.overview.refetch(),
        ]))
      }
    >
      {chain.length > 0 ? (
        <Card emphasis="strong">
          <View style={{ gap: space.md }}>
            <Txt variant="heading">{`Hôm nay cần ôn ${total} mục`}</Txt>
            <Button
              label="Ôn ngay"
              size="lg"
              fullWidth
              onPress={() => router.push(stepHref(chain[0]!, chain.slice(1)))}
            />
          </View>
        </Card>
      ) : (
        <EmptyState
          title="Hôm nay bạn ôn xong rồi"
          description="Câu hỏi và thẻ sẽ quay lại đúng lúc cần ôn. Học thêm bài mới nhé."
          action={{ label: 'Học bài tiếp', onPress: () => router.push('/') }}
        />
      )}
      {/* Chỉ hiện phần đang có việc: mục 0 câu chỉ dẫn tới màn trống. */}
      {(mistakeCount > 0 || t.questionsDue > 0 || cardCount > 0) && (
        <SectionTitle title="Chọn riêng" />
      )}
      <View style={{ gap: space.md }}>
        {mistakeCount > 0 && (
          <Entry
            icon="alert"
            title="Lỗi sai"
            hint={`${mistakeCount} câu làm sai — trả lời đúng 2 lần liên tiếp là xong`}
            href={routes.mistakes}
          />
        )}
        {questions > 0 && (
          <Entry
            icon="target"
            title="Câu hỏi đến hạn"
            hint={`${questions} câu đến hạn ôn`}
            href={routes.review}
          />
        )}
        {cardCount > 0 && (
          <Entry
            icon="layers"
            title="Ôn bộ thẻ"
            hint={`${cardCount} thẻ đến hạn`}
            href={routes.deckReview()}
          />
        )}
        {cracked.length > 0 && path.data && (
          <Card>
            <View style={{ gap: space.sm }}>
              <Txt variant="heading">Bài cần ôn lại</Txt>
              {cracked.map((l) => (
                <Button
                  key={l.id}
                  label={l.title}
                  icon="bolt"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.push(routes.lesson(path.data!.courseId, l.id))}
                />
              ))}
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}

function Entry({
  icon,
  title,
  hint,
  href,
}: {
  icon: IconName;
  title: string;
  hint: string;
  href: Href;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Card>
        <View style={styles.row}>
          <Icon name={icon} size={24} color={p.primary} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{title}</Txt>
            <Txt variant="small" tone="subtle">
              {hint}
            </Txt>
          </View>
          <Icon name="chevron-right" size={18} color={p.fgSubtle} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
