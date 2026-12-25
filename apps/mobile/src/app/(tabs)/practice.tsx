import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  Screen,
  SectionTitle,
  Txt,
  type IconName,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { useCourses } from '@/features/courses/courses-api';
import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { useCoursePath, usePrefs } from '@/features/learning/path/path-api';
import { pickActiveCourse } from '@/features/learning/path/path-logic';
import { crackedLessons } from '@/features/reviews/mistake-logic';
import { useMistakes } from '@/features/reviews/mistakes-api';
import { useReviewQueue } from '@/features/reviews/reviews-api';
import { reviewChain, stepHref } from '@/features/reviews/review-chain';
import { reviewCounts } from '@/features/reviews/review-counts';
import { useTodayPlan } from '@/features/home/use-today-plan';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

const CRACKED_SHOWN = 3;

/**
 * Tab Ôn (G7 §5.4): một nút "Ôn ngay" gộp lỗi sai → câu đến hạn → thẻ đến hạn; bên dưới là từng
 * phần cho ai muốn chọn riêng, và bài đang nứt của khoá đang học.
 */
export default function PracticeTab() {
  const t = useTodayPlan();
  const mistakes = useMistakes();
  const dueCards = useDueCardCount();
  const queue = useReviewQueue();
  // Chưa đọc được số nào đó thì chưa được nói "ôn xong rồi".
  const unknown = [mistakes, dueCards, queue].filter((q) => q.data === undefined);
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
    <View style={{ flex: 1 }}>
      <Screen
        width="reading"
        topInset
        onRefresh={async () =>
          void (await Promise.all([
            mistakes.refetch(),
            dueCards.refetch(),
            queue.refetch(),
            activeId ? path.refetch() : null,
            t.overview.refetch(),
          ]))
        }
      >
        {chain.length > 0 ? (
          <Txt variant="title" accessibilityRole="header">
            {tr('Hôm nay cần ôn {0} mục', total)}
          </Txt>
        ) : unknown.some((q) => q.isLoading) ? (
          <LoadingState rows={3} height={64} label={tr('Đang tải phần ôn tập')} />
        ) : unknown.length > 0 ? (
          <ErrorState
            title={tr('Không tải được phần ôn tập')}
            description={errorText(unknown.find((q) => q.error)?.error, tr('Vui lòng thử lại.'))}
            onRetry={() => unknown.forEach((q) => void q.refetch())}
          />
        ) : (
          <EmptyState
            title={tr('Hôm nay bạn ôn xong rồi')}
            action={{ label: tr('Học bài tiếp'), onPress: () => router.push('/') }}
          />
        )}
        {/* Chỉ hiện phần đang có việc: mục 0 câu chỉ dẫn tới màn trống. */}
        {(mistakeCount > 0 || questions > 0 || cardCount > 0) && (
          <View>
            <SectionTitle title={tr('Chọn riêng')} />
            <View style={{ gap: space.md }}>
              {mistakeCount > 0 && (
                <Entry
                  icon="alert"
                  title={tr('Lỗi sai')}
                  hint={tr('{0} câu', mistakeCount)}
                  href={routes.mistakes}
                />
              )}
              {questions > 0 && (
                <Entry
                  icon="target"
                  title={tr('Câu hỏi đến hạn')}
                  hint={tr('{0} câu', questions)}
                  href={routes.review}
                />
              )}
              {cardCount > 0 && (
                <Entry
                  icon="layers"
                  title={tr('Thẻ đến hạn')}
                  hint={tr('{0} thẻ', cardCount)}
                  href={routes.deckReview()}
                />
              )}
            </View>
          </View>
        )}
        {cracked.length > 0 && path.data && (
          <View>
            <SectionTitle title={tr('Bài cần ôn lại')} />
            <View style={{ gap: space.md }}>
              {cracked.map((l) => (
                <Entry
                  key={l.id}
                  icon="bolt"
                  title={l.title}
                  href={routes.lesson(path.data!.courseId, l.id)}
                />
              ))}
            </View>
          </View>
        )}
      </Screen>
      {chain.length > 0 && (
        <ActionBar inTabs>
          <Button
            label={tr('Ôn ngay')}
            size="lg"
            style={{ flex: 1 }}
            onPress={() => router.push(stepHref(chain[0]!, chain.slice(1)))}
          />
        </ActionBar>
      )}
    </View>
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
  hint?: string;
  href: Href;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={hint ? `${title}. ${hint}` : title}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Card>
        <View style={styles.row}>
          <Icon name={icon} size={24} color={p.fg} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{title}</Txt>
          </View>
          {hint && (
            <Txt variant="small" tone="subtle">
              {hint}
            </Txt>
          )}
          <Icon name="chevron-right" size={18} color={p.fgSubtle} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
