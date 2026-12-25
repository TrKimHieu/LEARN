import { PopIn } from '@/components/ui/pop-in';
import type { CoursePath } from '@learn/contracts';
import { router, useIsFocused } from 'expo-router';
import { memo, useCallback, useEffect, useState, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  AccessibilityInfo,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { Markdown, useMarkdown } from '@/components/markdown';
import { Mascot, type MascotState } from '@/components/mascot';
import {
  Card,
  EmptyState,
  ErrorState,
  InlineError,
  Icon,
  LessonNode,
  Screen,
  Sheet,
  Skeleton,
  Txt,
  UnitDivider,
  UnitHeader,
} from '@/components/ui';
import { UpdateNotice } from '@/components/update-notice';
import { AiJobProgress } from '@/features/ai/components/ai-job-progress';
import { useCostLabel } from '@/features/credits/credits-api';
import { GenerateLessonsCard } from '@/features/ai/components/generate-lessons-card';
import { useLessonJob } from '@/features/ai/lesson-job';
import { totalChunks } from '@/features/ai/length-warning';
import { useWelcome } from '@/features/onboarding/use-welcome';
import {
  useCourseDocuments,
  useCourses,
  useDropMissingCourse,
} from '@/features/courses/courses-api';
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
  unitAt,
} from '@/features/learning/path/path-logic';
import { useWidgetSync } from '@/features/widget/widget';
import { errorText, isNotFound } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useReminderSync } from '../use-reminder-sync';
import { useTodayPlan } from '../use-today-plan';
import { CourseSwitcher } from './course-switcher';
import { LearnTopBar } from './learn-top-bar';
import { UnitBanner } from './unit-banner';
import { UnitList, unitProgress } from './unit-list';
import { tr } from '@/i18n';
import { directionSign } from '@/i18n/direction';
import { dateLabel } from '@/lib/format';

/** Độ lệch ngang tối đa của lộ trình uốn cong. */
const SWING = 72;
const MASCOT = 80;
/** Chừa lại phía trên bài học tiếp, để còn thấy bài vừa xong. */
const LEAD = 160;

/**
 * Màn Học (G7 §5.1): thanh chỉ số và banner dính đầu màn (đổi tên khi dòng tên chương sau vừa khuất), lộ trình. Chưa có khoá thì màn trống mời
 * chọn tài liệu; lỗi (kể cả máy chủ cũ chưa có `/path`) thì báo lỗi có Thử lại.
 */
export function LearnHome() {
  const t = useTodayPlan();
  const courses = useCourses();
  const prefs = usePrefs();
  const list = courses.data?.courses ?? [];
  const activeId = pickActiveCourse(prefs.data?.activeCourseId ?? null, list);
  const path = useCoursePath(activeId);
  const gone = isNotFound(path.error);
  useDropMissingCourse(gone);
  const patchPrefs = usePatchPrefs();
  const [switching, setSwitching] = useState(false);
  const openSwitcher = useCallback(() => setSwitching(true), []);
  const closeSwitcher = useCallback(() => setSwitching(false), []);
  const setPrefs = patchPrefs.mutate;
  const pickCourse = useCallback((id: string) => setPrefs({ activeCourseId: id }), [setPrefs]);
  useReminderSync(t, prefs.data?.reminderHour);
  useWidgetSync(t.overview.data, t.questionsDue, path.data);
  const empty = courses.data != null && list.length === 0;
  useWelcome(empty);

  const overview = t.overview.data;
  const active = list.find((c) => c.id === activeId);
  // Người được chia sẻ chỉ học: máy chủ từ chối sinh bài.
  const viewer = active?.access === 'VIEWER';
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const units = path.data?.units.some((u) => u.lessons.length > 0) ? path.data.units : null;

  // Vị trí từng chương trong khung cuộn, đo bằng onLayout.
  const scroller = useRef<ScrollViewInstance>(null);
  const pathTop = useRef(0);
  const tops = useRef(new Map<string, number>());
  // Mép dưới dòng tên chương, tính từ đầu chương đó.
  const dividers = useRef(new Map<string, number>());
  // Bài học tiếp: vị trí trong chương của nó, và khoá đã được cuộn tới sẵn.
  const nextAt = useRef<{ unitId: string; y: number } | null>(null);
  const shownCourse = useRef<string | null>(null);
  // Các hàm này giữ nguyên giữa các lần vẽ để `PathView` không vẽ lại khi banner đổi chương.
  const onUnitLayout = useCallback((id: string, y: number) => void tops.current.set(id, y), []);
  const onNameLayout = useCallback(
    (id: string, bottom: number) => void dividers.current.set(id, bottom),
    [],
  );
  const onNextLayout = useCallback(
    (unitId: string, nextY: number) => {
      nextAt.current = { unitId, y: nextY };
      setTimeout(() => {
        const top = nextAt.current && tops.current.get(nextAt.current.unitId);
        if (top == null || !activeId || shownCourse.current === activeId) return;
        shownCourse.current = activeId;
        const y = pathTop.current + top + nextAt.current!.y - LEAD;
        if (y > 0) scroller.current?.scrollTo({ y, animated: false });
      });
    },
    [activeId],
  );
  const [seen, setSeen] = useState<string | null>(null);
  const [listing, setListing] = useState(false);
  const [guide, setGuide] = useState<Guide | null>(null);

  const learning = path.data ? bannerUnit(path.data) : null;
  const seenIndex = units?.findIndex((u) => u.id === seen) ?? -1;
  const index = seenIndex >= 0 ? seenIndex : (learning?.unitIndex ?? 1) - 1;
  // Chưa cuộn thì đầu màn là chương đầu.
  const shownIndex = seen === null ? 0 : index;
  const shown = units?.[shownIndex];

  const nameEnd = (id: string) => {
    const top = tops.current.get(id);
    return top === undefined ? undefined : top + (dividers.current.get(id) ?? 0);
  };
  const onScroll = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!units) return;
    const y = e.contentOffset.y;
    // Chương chưa có bài vẫn là thẻ riêng, không lên banner. Cộng 1 vì vị trí cuộn bị làm tròn.
    const k = unitAt(
      units.map((u) => (u.status === 'READY' ? nameEnd(u.id) : undefined)),
      y - space.lg - pathTop.current + 1,
    );
    setSeen(units[k]!.id);
  };
  const jump = (k: number) => {
    const u = units![k]!;
    setListing(false);
    const ready = u.status === 'READY';
    if (ready) setSeen(u.id);
    const top = ready ? nameEnd(u.id) : tops.current.get(u.id);
    scroller.current?.scrollTo({
      y: k === 0 ? 0 : space.lg + pathTop.current + (top ?? 0),
      animated: true,
    });
  };

  const header = (
    <LearnTopBar
      course={active}
      streak={overview?.activeStreak}
      studiedToday={(overview?.lastStudyDay ?? '') >= t.day}
      onSwitch={openSwitcher}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <View
        style={{
          paddingTop: insets.top + (layout.shortHeight ? space.sm : space.lg),
          paddingLeft: insets.left + layout.gutter,
          paddingRight: insets.right + layout.gutter,
        }}
      >
        {/* Điện thoại xoay ngang ít chỗ dọc: thanh trên và banner chương chung một hàng. */}
        <View
          style={[styles.top, { maxWidth: contentWidth.wide }, layout.shortHeight && styles.topRow]}
        >
          {layout.shortHeight ? <View style={styles.half}>{header}</View> : header}
          {shown && (
            <UnitBanner
              compact={layout.shortHeight}
              unit={{
                unitIndex: shownIndex + 1,
                title: shown.title,
                lessonIndex: learning!.lessonIndex,
                lessonCount: shown.lessons.length,
                guidebookMd: shown.guidebookMd ?? null,
              }}
              status={
                shownIndex === learning!.unitIndex - 1
                  ? undefined
                  : tr('Chương {0} · {1}', shownIndex + 1, unitProgress(shown))
              }
              onOpen={() => setListing(true)}
              onGuide={
                shown.status === 'READY' && shown.guidebookMd
                  ? () => setGuide({ title: shown.title, md: shown.guidebookMd! })
                  : undefined
              }
            />
          )}
        </View>
      </View>
      <Screen
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onRefresh={async () =>
          void (await Promise.all([
            courses.refetch(),
            activeId ? path.refetch() : null,
            t.overview.refetch(),
          ]))
        }
      >
        <UpdateNotice />
        {patchPrefs.isError && (
          <InlineError>{tr('Không đổi được khoá đang học, vui lòng thử lại.')}</InlineError>
        )}
        {!courses.data && !courses.isLoading ? (
          <ErrorState
            title={tr('Không tải được khoá học')}
            description={errorText(courses.error, tr('Vui lòng thử lại.'))}
            onRetry={() => void courses.refetch()}
          />
        ) : empty ? (
          <EmptyState
            title={tr('Bắt đầu bằng một tài liệu bạn đang cần học')}
            action={{
              label: tr('Chọn tài liệu'),
              icon: 'upload',
              onPress: () => router.push(routes.newCourse),
            }}
          />
        ) : (gone ? !courses.isFetching : activeId && !path.data && !path.isLoading) ? (
          <ErrorState
            title={tr('Không tải được lộ trình')}
            description={errorText(path.error, tr('Vui lòng thử lại.'))}
            onRetry={() => void path.refetch()}
          />
        ) : !path.data ? (
          <View accessible accessibilityLabel={tr('Đang tải lộ trình')} style={{ gap: space.lg }}>
            <Skeleton height={72} />
            <Skeleton height={260} />
          </View>
        ) : path.data.units.every((u) => u.lessons.length === 0) ? (
          viewer ? (
            <EmptyState title={tr('Chủ khoá chưa tạo bài học nào')} />
          ) : (
            <FirstLessons key={path.data.courseId} courseId={path.data.courseId} />
          )
        ) : (
          <View testID="path" onLayout={(e) => (pathTop.current = e.nativeEvent.layout.y)}>
            <PathView
              path={path.data}
              canGenerate={!viewer}
              mascot={pathMascot(overview, t.day)}
              onUnitLayout={onUnitLayout}
              onNameLayout={onNameLayout}
              onNextLayout={onNextLayout}
            />
          </View>
        )}
        <CourseSwitcher
          open={switching}
          onClose={closeSwitcher}
          courses={list}
          activeId={activeId}
          onPick={pickCourse}
        />
        <Sheet open={listing} onClose={() => setListing(false)} title={tr('Các chương')}>
          {listing && units && (
            <UnitList units={units} current={(learning?.unitIndex ?? 1) - 1} onPick={jump} />
          )}
        </Sheet>
        <GuideSheet guide={guide} onClose={() => setGuide(null)} />
      </Screen>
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
    AccessibilityInfo.announceForAccessibility(tr('{0} đã sẵn sàng', done[0]!.title));
  }, [path]);
  useEffect(() => {
    if (!fresh.size) return;
    const timer = setTimeout(() => setFresh(new Set<string>()), 6000);
    return () => clearTimeout(timer);
  }, [fresh]);
  return fresh;
}

type Guide = { title: string; md: string };

const PathView = memo(function PathView({
  path,
  canGenerate,
  mascot,
  onUnitLayout,
  onNameLayout,
  onNextLayout,
}: {
  path: CoursePath;
  canGenerate: boolean;
  mascot: MascotState;
  onUnitLayout: (unitId: string, y: number) => void;
  onNameLayout: (unitId: string, bottom: number) => void;
  onNextLayout: (unitId: string, y: number) => void;
}) {
  const p = usePalette();
  const generate = useGenerateUnit(path.courseId);
  const costLabel = useCostLabel();
  const failed = (unitId: string) =>
    generate.isError && generate.variables === unitId
      ? errorText(generate.error, tr('Không tạo được, thử lại sau.'))
      : null;
  const next = nextLessonId(path);
  const fresh = useFreshUnits(path);
  // Số thứ tự bài và đường cong chạy liên tục qua các chương.
  const starts = path.units.map((_, k) =>
    path.units.slice(0, k).reduce((n, x) => n + x.lessons.length, 0),
  );
  return (
    <View style={{ gap: space.xl }}>
      {path.masteredAt && (
        <Card emphasis="strong" style={styles.celebrate}>
          <Mascot state="celebrate" size={MASCOT} />
          <View style={styles.row}>
            <Icon name="trophy" size={22} color={p.fg} weight="fill" />
            <Txt variant="heading">{tr('Đã thuộc tài liệu')}</Txt>
          </View>
          <Txt variant="caption" tone="subtle">
            {dateLabel(path.masteredAt)}
          </Txt>
        </Card>
      )}
      {path.units.map((u, k) => (
        <View
          key={u.id}
          testID={`unit-${u.id}`}
          onLayout={(e) => onUnitLayout(u.id, e.nativeEvent.layout.y)}
          style={{ gap: space.lg }}
        >
          {fresh.has(u.id) && (
            <PopIn style={styles.celebrate}>
              <Mascot state="celebrate" size={MASCOT} />
              <Txt variant="heading" accessibilityLiveRegion="polite">
                {tr('{0} đã sẵn sàng', u.title)}
              </Txt>
            </PopIn>
          )}
          {u.status === 'READY' ? (
            (k > 0 || !!u.generation?.missing) && (
              <UnitDivider
                testID={`divider-${u.id}`}
                title={k > 0 ? u.title : undefined}
                missing={u.generation?.missing}
                retrying={
                  !!u.generation?.retrying || (generate.isPending && generate.variables === u.id)
                }
                progress={u.generation?.progress}
                error={failed(u.id)}
                onRetry={canGenerate ? () => generate.mutate(u.id) : undefined}
                onLayout={({ nativeEvent: { layout } }) =>
                  onNameLayout(u.id, layout.y + layout.height)
                }
              />
            )
          ) : (
            <UnitHeader
              title={u.title}
              status={u.status}
              onGenerate={
                u.id === 'default' || !canGenerate ? undefined : () => generate.mutate(u.id)
              }
              generateLabel={costLabel(tr('Tạo chương'), 'UNIT')}
              generating={generate.isPending && generate.variables === u.id}
              generation={u.generation}
              error={failed(u.id)}
            />
          )}
          {u.lessons.map((l, i) => {
            const position = starts[k]! + i + 1;
            const shift = pathCurve(position - 1) * SWING;
            const isNext = l.id === next;
            return (
              <View
                key={l.id}
                {...(isNext && {
                  testID: 'next-lesson',
                  onLayout: (e: LayoutChangeEvent) => onNextLayout(u.id, e.nativeEvent.layout.y),
                })}
              >
                <PopIn style={styles.nodeRow} active={fresh.has(u.id)} delay={i * 120}>
                  <View
                    style={[styles.node, { transform: [{ translateX: shift * directionSign }] }]}
                  >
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
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
});

function PathMascot({ state, side }: { state: MascotState; side: 'left' | 'right' }) {
  const focused = useIsFocused();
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
      accessibilityLabel={tr('Linh vật')}
      style={[styles.mascot, side === 'left' ? { left: space.lg } : { right: space.lg }]}
    >
      <Mascot state={poked ? 'excited' : state} size={MASCOT} paused={!focused} />
    </Pressable>
  );
}

/** Khoá mới chưa có bài: sinh bài ngay tại màn Học (G7 — tạo khoá từ tệp xong về đây). */
function FirstLessons({ courseId }: { courseId: string }) {
  const docs = useCourseDocuments(courseId);
  const { jobId, checking, setJobId } = useLessonJob(courseId);
  const finish = useCallback(() => setJobId(null), [setJobId]);
  const list = docs.data?.documents;
  if (jobId) {
    return (
      <View style={styles.first}>
        <AiJobProgress jobId={jobId} onDone={finish} />
      </View>
    );
  }
  if (checking || docs.isLoading) return <Skeleton height={160} />;
  if (!list) {
    return (
      <ErrorState
        title={tr('Không tải được tài liệu của khoá')}
        description={errorText(docs.error, tr('Vui lòng thử lại.'))}
        onRetry={() => void docs.refetch()}
      />
    );
  }
  if (list.every((d) => d.status === 'FAILED')) {
    return (
      <EmptyState
        title={tr('Khoá chưa có tài liệu nào đọc được')}
        action={{
          label: tr('Thêm tài liệu'),
          icon: 'upload',
          onPress: () => router.push(routes.addDocument(courseId)),
        }}
      />
    );
  }
  return (
    <View style={styles.first}>
      <View style={styles.celebrate}>
        <Mascot state="excited" size={96} />
      </View>
      <GenerateLessonsCard
        courseId={courseId}
        hasExtractedDoc={list.some((d) => d.status === 'EXTRACTED')}
        chunkCount={totalChunks(list)}
        documentsLoading={docs.isLoading}
        busy={false}
        onStarted={setJobId}
      />
    </View>
  );
}

function GuideSheet({ guide, onClose }: { guide: Guide | null; onClose: () => void }) {
  const { tokens } = useMarkdown(guide?.md ?? '');
  return (
    <Sheet
      open={guide !== null}
      onClose={onClose}
      title={guide ? tr('Tóm tắt: {0}', guide.title) : ''}
    >
      <Markdown tokens={tokens} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  first: { flexGrow: 1, justifyContent: 'center', gap: space.lg },
  top: { width: '100%', alignSelf: 'center', gap: space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  half: { flex: 1.2 },
  celebrate: { alignItems: 'center', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nodeRow: { alignItems: 'center', justifyContent: 'center' },
  node: { alignItems: 'center', gap: space.xs },
  nodeName: { width: 160, textAlign: 'center' },
  mascot: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
