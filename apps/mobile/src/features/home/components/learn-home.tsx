import type { CoursePath } from '@learn/contracts';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Markdown, useMarkdown } from '@/components/markdown';
import { Mascot } from '@/components/mascot';
import {
  ErrorState,
  InlineError,
  Icon,
  IconButton,
  LessonNode,
  Screen,
  Sheet,
  Skeleton,
  StatChip,
  Txt,
  UnitHeader,
} from '@/components/ui';
import { UpdateNotice } from '@/components/update-notice';
import { useCourses } from '@/features/courses/courses-api';
import { nodeKind } from '@/features/learning/path/node-look';
import {
  useCoursePath,
  useGenerateUnit,
  usePatchPrefs,
  usePrefs,
} from '@/features/learning/path/path-api';
import {
  nextLessonId,
  pathMascot,
  pickActiveCourse,
  zigzag,
} from '@/features/learning/path/path-logic';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { errorText, isNotFound } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useReminderSync } from '../use-reminder-sync';
import { useTodayPlan } from '../use-today-plan';
import { CourseSwitcher } from './course-switcher';
import { TodayView } from './today-view';

/** Độ lệch ngang tối đa của lộ trình zig-zag. */
const SWING = 64;
const MASCOT = 64;

/**
 * Màn Học G6: lộ trình của khoá đang học (spec G6 "Các màn và dữ liệu"). Máy chủ cũ chưa có `/path`
 * (404) thì quay về màn "Hôm nay" cũ.
 */
export function LearnHome() {
  const t = useTodayPlan();
  const courses = useCourses();
  const prefs = usePrefs();
  const list = courses.data?.courses ?? [];
  const activeId = pickActiveCourse(prefs.data?.activeCourseId ?? null, list);
  const path = useCoursePath(activeId);
  const patchPrefs = usePatchPrefs();
  const [switching, setSwitching] = useState(false);
  // Không có khoá, không tải được khoá, hoặc máy chủ cũ chưa có /path: màn Hôm nay cũ (tự đồng bộ nhắc).
  const fallback =
    (courses.isSuccess && list.length === 0) ||
    Boolean(courses.error) ||
    Boolean(path.error && isNotFound(path.error));
  useReminderSync(t, !fallback);
  if (fallback) return <TodayView />;

  const overview = t.overview.data;
  const active = list.find((c) => c.id === activeId);
  const header = (
    <Header
      title={active?.title ?? 'Học'}
      streak={overview?.activeStreak ?? 0}
      freezes={overview?.streakFreezes ?? 0}
      onSwitch={() => setSwitching(true)}
    />
  );

  return (
    <Screen
      topInset
      onRefresh={async () =>
        void (await Promise.all([activeId ? path.refetch() : null, t.overview.refetch()]))
      }
    >
      {header}
      <UpdateNotice />
      {patchPrefs.isError && (
        <InlineError>Không đổi được khóa đang học, vui lòng thử lại.</InlineError>
      )}
      {path.error ? (
        <ErrorState
          title="Không tải được lộ trình"
          description={errorText(path.error, 'Vui lòng thử lại.')}
          onRetry={() => void path.refetch()}
        />
      ) : !path.data ? (
        <View accessible accessibilityLabel="Đang tải lộ trình" style={{ gap: space.lg }}>
          <Skeleton height={72} />
          <Skeleton height={260} />
        </View>
      ) : (
        <PathView path={path.data} mascot={pathMascot(overview, t.day)} />
      )}
      <CourseSwitcher
        open={switching}
        onClose={() => setSwitching(false)}
        courses={list}
        activeId={activeId}
        onPick={(id) => patchPrefs.mutate({ activeCourseId: id })}
      />
    </Screen>
  );
}

function Header({
  title,
  streak,
  freezes,
  onSwitch,
}: {
  title: string;
  streak: number;
  freezes: number;
  onSwitch: () => void;
}) {
  const p = usePalette();
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.row}>
        <Pressable
          onPress={onSwitch}
          accessibilityRole="button"
          accessibilityLabel={`Khóa đang học: ${title}. Đổi khóa`}
          style={[styles.row, { flex: 1, minHeight: 44 }]}
        >
          <Txt variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          <Icon name="chevron-down" size={20} color={p.fgMuted} />
        </Pressable>
        <NotificationBell />
        <IconButton
          icon="user"
          label="Cài đặt và tài khoản"
          onPress={() => router.push(routes.settings)}
          size={44}
        />
      </View>
      <View style={styles.row}>
        <StatChip icon="flame" value={streak} label={`Chuỗi ${streak} ngày học`} />
        <StatChip icon="snowflake" value={freezes} label={`Còn ${freezes} lượt giữ chuỗi`} />
      </View>
    </View>
  );
}

function PathView({ path, mascot }: { path: CoursePath; mascot: 'idle' | 'sleeping' }) {
  const generate = useGenerateUnit(path.courseId);
  const [guide, setGuide] = useState<{ title: string; md: string } | null>(null);
  const next = nextLessonId(path);
  // Số thứ tự bài đánh liên tục qua các chương.
  const starts = path.units.map((_, k) =>
    path.units.slice(0, k).reduce((n, x) => n + x.lessons.length, 0),
  );
  return (
    <View style={{ gap: space.xl }}>
      {path.units.map((u, k) => (
        <View key={u.id} style={{ gap: space.lg }}>
          <UnitHeader
            title={u.title}
            done={u.completedCount}
            total={u.lessonCount}
            status={u.status}
            mastered={u.mastered}
            onGuidebook={
              u.guidebookMd ? () => setGuide({ title: u.title, md: u.guidebookMd! }) : undefined
            }
            onGenerate={u.id === 'default' ? undefined : () => generate.mutate(u.id)}
          />
          {u.lessons.map((l, i) => {
            const position = starts[k]! + i + 1;
            const shift = zigzag(i) * SWING;
            const isNext = l.id === next;
            return (
              <View key={l.id} style={[styles.nodeRow, { transform: [{ translateX: shift }] }]}>
                {isNext && shift >= 0 && <Mascot state={mascot} size={MASCOT} />}
                <LessonNode
                  kind={nodeKind(l.strength, isNext)}
                  position={position}
                  title={l.title}
                  onPress={() => router.push(routes.lesson(path.courseId, l.id))}
                />
                {isNext && shift < 0 && <Mascot state={mascot} size={MASCOT} />}
              </View>
            );
          })}
        </View>
      ))}
      <GuideSheet guide={guide} onClose={() => setGuide(null)} />
    </View>
  );
}

function GuideSheet({
  guide,
  onClose,
}: {
  guide: { title: string; md: string } | null;
  onClose: () => void;
}) {
  const { tokens } = useMarkdown(guide?.md ?? '');
  return (
    <Sheet open={guide !== null} onClose={onClose} title={guide ? `Bí kíp: ${guide.title}` : ''}>
      <Markdown tokens={tokens} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nodeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
});
