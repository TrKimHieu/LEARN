import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, PageHeader, Screen, Txt, type IconName } from '@/components/ui';
import { useCourses } from '@/features/courses/courses-api';
import { useCoursePath, usePrefs } from '@/features/learning/path/path-api';
import { pickActiveCourse } from '@/features/learning/path/path-logic';
import { crackedLessons } from '@/features/reviews/mistake-logic';
import { useMistakes } from '@/features/reviews/mistakes-api';
import { useTodayPlan } from '@/features/home/use-today-plan';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

const CRACKED_SHOWN = 3;

/** Tab Ôn tập G6: lỗi sai, câu hỏi và thẻ đến hạn, bài đang nứt của khoá đang học. */
export default function PracticeTab() {
  const t = useTodayPlan();
  const mistakes = useMistakes();
  const courses = useCourses();
  const prefs = usePrefs();
  const activeId = pickActiveCourse(
    prefs.data?.activeCourseId ?? null,
    courses.data?.courses ?? [],
  );
  const path = useCoursePath(activeId);
  const mistakeCount = mistakes.data?.items.length ?? 0;
  const cracked = crackedLessons(path.data).slice(0, CRACKED_SHOWN);

  return (
    <Screen
      topInset
      onRefresh={async () =>
        void (await Promise.all([
          mistakes.refetch(),
          activeId ? path.refetch() : null,
          t.overview.refetch(),
        ]))
      }
    >
      <PageHeader title="Ôn tập" />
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
          hint="Lật thẻ đến hạn của mọi bộ thẻ"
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
