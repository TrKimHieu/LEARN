import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  PageHeader,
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
  const chain = reviewChain({ mistakes: mistakeCount, due: t.questionsDue, cards: cardCount });
  const total = mistakeCount + t.questionsDue + cardCount;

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
      <PageHeader title="Ôn tập" />
      {chain.length > 0 ? (
        <Card emphasis="strong">
          <View style={{ gap: space.md }}>
            <Txt variant="heading">{`Hôm nay cần ôn ${total} mục`}</Txt>
            <Txt variant="small" tone="subtle">
              {`${mistakeCount} lỗi sai · ${t.questionsDue} câu đến hạn · ${cardCount} thẻ`}
            </Txt>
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
      <SectionTitle title="Chọn riêng" />
      <View style={{ gap: space.md }}>
        <Entry
          icon="alert"
          title="Lỗi sai"
          hint={
            mistakes.isError
              ? 'Chưa tải được'
              : mistakeCount > 0
                ? `${mistakeCount} câu chưa khép — đúng 2 lần liên tiếp để khép`
                : 'Không còn lỗi sai nào'
          }
          href={mistakeCount > 0 ? routes.mistakes : null}
        />
        <Entry
          icon="target"
          title="Câu hỏi đến hạn"
          hint={
            t.questionsDue > 0
              ? `${t.questionsDue} câu đến hạn ôn`
              : 'Ôn lại câu hỏi bài tập theo lịch'
          }
          href={routes.review}
        />
        <Entry
          icon="list"
          title="Ôn bộ thẻ"
          hint={cardCount > 0 ? `${cardCount} thẻ đến hạn` : 'Lật thẻ đến hạn của mọi bộ thẻ'}
          href={routes.deckReview()}
        />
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
  href: Href | null;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={href ? () => router.push(href) : undefined}
      disabled={!href}
      accessibilityRole="button"
      accessibilityState={{ disabled: !href }}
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
          {href && <Icon name="chevron-right" size={18} color={p.fgSubtle} />}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
