import { PopIn } from '@/components/ui/pop-in';
import type { CoursePath } from '@learn/contracts';
import { router } from 'expo-router';
import { useEffect, useState, useRef } from 'react';
import { Pressable, StyleSheet, View, AccessibilityInfo } from 'react-native';
import { Markdown, useMarkdown } from '@/components/markdown';
import { Mascot, type MascotState } from '@/components/mascot';
import {
  EmptyState,
  ErrorState,
  InlineError,
  Icon,
  LessonNode,
  Screen,
  Sheet,
  Skeleton,
  StatChip,
  Txt,
  UnitHeader,
} from '@/components/ui';
import { UpdateNotice } from '@/components/update-notice';
import { AiJobProgress } from '@/features/ai/components/ai-job-progress';
import { GenerateLessonsCard } from '@/features/ai/components/generate-lessons-card';
import { useCourseDocuments, useCourses } from '@/features/courses/courses-api';
import { nodeKind } from '@/features/learning/path/node-look';
import {
  useCoursePath,
  useGenerateUnit,
  usePatchPrefs,
  usePrefs,
} from '@/features/learning/path/path-api';
import {
  bannerUnit,
  nextLessonId,
  pathMascot,
  pickActiveCourse,
  pathCurve,
} from '@/features/learning/path/path-logic';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useReminderSync } from '../use-reminder-sync';
import { useTodayPlan } from '../use-today-plan';
import { CourseSwitcher } from './course-switcher';
import { UnitBanner } from './unit-banner';

/** Độ lệch ngang tối đa của lộ trình uốn cong. */
const SWING = 72;
const MASCOT = 80;

/**
 * Màn Học (G7 §5.1): thanh chỉ số, banner chương đang học, lộ trình. Chưa có khoá thì màn trống mời
 * chọn tài liệu; lỗi (kể cả máy chủ cũ chưa có `/path`) thì báo lỗi có Thử lại.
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
  useReminderSync(t, true);
  const empty = courses.isSuccess && list.length === 0;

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
        <InlineError>Không đổi được khoá đang học, vui lòng thử lại.</InlineError>
      )}
      {courses.error ? (
        <ErrorState
          title="Không tải được khoá học"
          description={errorText(courses.error, 'Vui lòng thử lại.')}
          onRetry={() => void courses.refetch()}
        />
      ) : empty ? (
        <EmptyState
          title="Bắt đầu bằng một tài liệu bạn đang cần học"
          action={{
            label: 'Chọn tài liệu',
            icon: 'upload',
            onPress: () => router.push(routes.newCourse),
          }}
        />
      ) : path.error ? (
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
      ) : path.data.units.every((u) => u.lessons.length === 0) ? (
        <FirstLessons courseId={path.data.courseId} onDone={() => void path.refetch()} />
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
          accessibilityLabel={`Khoá đang học: ${title}. Đổi khoá`}
          style={[styles.row, { flex: 1, minHeight: 44 }]}
        >
          {/* Tên khoá dài: xuống 2 dòng, cỡ chữ nhỏ hơn title để vẫn đọc được. */}
          <Txt variant="heading" numberOfLines={2} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          <Icon name="chevron-down" size={20} color={p.fgMuted} />
        </Pressable>
        <NotificationBell />
      </View>
      <View style={styles.row}>
        {/* Người mới: "0 ngày" chỉ làm nản. */}
        {streak > 0 && (
          <StatChip
            icon="flame"
            value={`${streak} ngày liên tiếp`}
            label={`Chuỗi ${streak} ngày học`}
          />
        )}
        {freezes > 0 && (
          <StatChip
            icon="snowflake"
            value={`${freezes} ngày nghỉ`}
            label={`Còn ${freezes} ngày được nghỉ mà không mất chuỗi`}
          />
        )}
      </View>
    </View>
  );
}

/** Chương vừa chuyển từ đang tạo sang sẵn sàng trong lúc màn đang mở: ăn mừng vài giây. */
function useFreshUnits(path: CoursePath): ReadonlySet<string> {
  const before = useRef(new Map<string, string>());
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set<string>());
  useEffect(() => {
    const done = path.units.filter(
      (u) => u.status === 'READY' && before.current.get(u.id) === 'GENERATING',
    );
    before.current = new Map(path.units.map((u) => [u.id, u.status]));
    if (!done.length) return;
    setFresh(new Set(done.map((u) => u.id)));
    AccessibilityInfo.announceForAccessibility(`${done[0]!.title} đã sẵn sàng`);
  }, [path]);
  useEffect(() => {
    if (!fresh.size) return;
    const timer = setTimeout(() => setFresh(new Set<string>()), 6000);
    return () => clearTimeout(timer);
  }, [fresh]);
  return fresh;
}

function PathView({ path, mascot }: { path: CoursePath; mascot: MascotState }) {
  const generate = useGenerateUnit(path.courseId);
  const [guide, setGuide] = useState<{ title: string; md: string } | null>(null);
  const next = nextLessonId(path);
  const fresh = useFreshUnits(path);
  const banner = bannerUnit(path);
  // Số thứ tự bài đánh liên tục qua các chương.
  const starts = path.units.map((_, k) =>
    path.units.slice(0, k).reduce((n, x) => n + x.lessons.length, 0),
  );
  return (
    <View style={{ gap: space.xl }}>
      {banner && (
        <UnitBanner
          unit={banner}
          onGuide={
            banner.guidebookMd
              ? () => setGuide({ title: banner.title, md: banner.guidebookMd! })
              : undefined
          }
        />
      )}
      {path.units.map((u, k) => (
        <View key={u.id} style={{ gap: space.lg }}>
          {/* Banner đã là tiêu đề của chương đang học; chương chưa sẵn sàng vẫn cần nút Tạo chương. */}
          {fresh.has(u.id) && (
            <PopIn style={styles.celebrate}>
              <Mascot state="celebrate" size={MASCOT} />
              <Txt variant="heading" accessibilityLiveRegion="polite">
                {`${u.title} đã sẵn sàng`}
              </Txt>
            </PopIn>
          )}
          {!(banner && k === banner.unitIndex - 1 && u.status === 'READY' && !u.generation) && (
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
              generating={generate.isPending && generate.variables === u.id}
              generation={u.generation}
              error={
                generate.isError && generate.variables === u.id
                  ? errorText(generate.error, 'Không tạo được chương, thử lại sau.')
                  : null
              }
            />
          )}
          {u.lessons.map((l, i) => {
            const position = starts[k]! + i + 1;
            const shift = pathCurve(i) * SWING;
            const isNext = l.id === next;
            return (
              <PopIn key={l.id} style={styles.nodeRow} active={fresh.has(u.id)} delay={i * 120}>
                <View style={[styles.node, { transform: [{ translateX: shift }] }]}>
                  <LessonNode
                    kind={nodeKind(l.strength, isNext)}
                    position={position}
                    title={l.title}
                    onPress={() => router.push(routes.lesson(path.courseId, l.id))}
                  />
                  {/* Nút tròn không tự nói được là bài nào. Trình đọc màn hình đã có tên ở nút. */}
                  <Txt
                    variant="caption"
                    tone={isNext ? 'fg' : 'subtle'}
                    numberOfLines={2}
                    style={styles.nodeName}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                    onPress={() => router.push(routes.lesson(path.courseId, l.id))}
                  >
                    {l.title}
                  </Txt>
                </View>
                {/* Mascot đứng ở phía trống, xa nút bài; chạm vào thì nó hào hứng một lúc. */}
                {isNext && <PathMascot state={mascot} side={shift > 0 ? 'left' : 'right'} />}
              </PopIn>
            );
          })}
        </View>
      ))}
      <GuideSheet guide={guide} onClose={() => setGuide(null)} />
    </View>
  );
}

function PathMascot({ state, side }: { state: MascotState; side: 'left' | 'right' }) {
  const [poked, setPoked] = useState(false);
  useEffect(() => {
    if (!poked) return;
    const id = setTimeout(() => setPoked(false), 2500);
    return () => clearTimeout(id);
  }, [poked]);
  return (
    <Pressable
      onPress={() => setPoked(true)}
      accessibilityRole="button"
      accessibilityLabel="Linh vật"
      style={[styles.mascot, side === 'left' ? { left: space.lg } : { right: space.lg }]}
    >
      <Mascot state={poked ? 'excited' : state} size={MASCOT} />
    </Pressable>
  );
}

/** Khoá mới chưa có bài: sinh bài ngay tại màn Học (G7 — tạo khoá từ tệp xong về đây). */
function FirstLessons({ courseId, onDone }: { courseId: string; onDone: () => void }) {
  const docs = useCourseDocuments(courseId);
  const [jobId, setJobId] = useState<string | null>(null);
  const hasExtractedDoc = Boolean(docs.data?.documents.some((d) => d.status === 'EXTRACTED'));
  return jobId ? (
    <AiJobProgress
      jobId={jobId}
      onDone={() => {
        setJobId(null);
        onDone();
      }}
    />
  ) : (
    <GenerateLessonsCard
      courseId={courseId}
      hasExtractedDoc={hasExtractedDoc}
      documentsLoading={docs.isLoading}
      busy={false}
      onStarted={setJobId}
    />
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
    <Sheet open={guide !== null} onClose={onClose} title={guide ? `Tóm tắt: ${guide.title}` : ''}>
      <Markdown tokens={tokens} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  celebrate: { alignItems: 'center', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nodeRow: { alignItems: 'center', justifyContent: 'center' },
  node: { alignItems: 'center', gap: space.xs },
  nodeName: { width: 160, textAlign: 'center' },
  mascot: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
