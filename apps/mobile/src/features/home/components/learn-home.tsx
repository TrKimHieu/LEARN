import { PopIn } from '@/components/ui/pop-in';
import type { CoursePath } from '@learn/contracts';
import { router } from 'expo-router';
import { useEffect, useState, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  AccessibilityInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  StatChip,
  Txt,
  UnitHeader,
} from '@/components/ui';
import { UpdateNotice } from '@/components/update-notice';
import { AiJobProgress } from '@/features/ai/components/ai-job-progress';
import { creditText } from '@/features/credits/credit-text';
import { useCostLabel, useCredits } from '@/features/credits/credits-api';
import { GenerateLessonsCard } from '@/features/ai/components/generate-lessons-card';
import { totalChunks } from '@/features/ai/length-warning';
import { HeartsChip } from '@/features/game/components/hearts-chip';
import { UnitChest } from '@/features/game/components/unit-chest';
import { useWelcome } from '@/features/onboarding/use-welcome';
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
  unitAt,
} from '@/features/learning/path/path-logic';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useReminderSync } from '../use-reminder-sync';
import { useTodayPlan } from '../use-today-plan';
import { CourseSwitcher } from './course-switcher';
import { UnitBanner } from './unit-banner';
import { UnitList, unitProgress } from './unit-list';

/** Độ lệch ngang tối đa của lộ trình uốn cong. */
const SWING = 72;
const MASCOT = 80;

/** Chương kế tiếp lên banner ngay trước khi tiêu đề của nó khuất khỏi mép trên. */
const SWITCH_EARLY = 40;

/**
 * Màn Học (G7 §5.1): thanh chỉ số và banner dính đầu màn (đổi theo chương đang cuộn tới), lộ trình. Chưa có khoá thì màn trống mời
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
  useReminderSync(t, prefs.data?.reminderHour);
  const empty = courses.isSuccess && list.length === 0;
  useWelcome(empty);

  const overview = t.overview.data;
  const active = list.find((c) => c.id === activeId);
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const units = path.data?.units.some((u) => u.lessons.length > 0) ? path.data.units : null;

  // Vị trí từng chương trong khung cuộn, đo bằng onLayout.
  const scroller = useRef<ScrollViewInstance>(null);
  const pathTop = useRef(0);
  const tops = useRef(new Map<string, number>());
  const [seen, setSeen] = useState<string | null>(null);
  const [listing, setListing] = useState(false);
  const [guide, setGuide] = useState<Guide | null>(null);

  const learning = path.data ? bannerUnit(path.data) : null;
  const seenIndex = units?.findIndex((u) => u.id === seen) ?? -1;
  const index = seenIndex >= 0 ? seenIndex : (learning?.unitIndex ?? 1) - 1;
  // Chưa cuộn thì đầu màn là chương đầu.
  const shownIndex = seen === null ? 0 : index;
  const shown = units?.[shownIndex];

  const onScroll = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!units) return;
    const y = e.contentOffset.y;
    // Chương cuối ngắn không bao giờ chạm mép trên: cuộn hết đáy thì tính là đang xem nó.
    const atEnd = y > 0 && y + e.layoutMeasurement.height >= e.contentSize.height - 1;
    const k = atEnd
      ? units.length - 1
      : unitAt(
          units.map((u) => tops.current.get(u.id)),
          y - space.lg - pathTop.current + SWITCH_EARLY,
        );
    setSeen(units[k]!.id);
  };
  const jump = (k: number) => {
    const u = units![k]!;
    setListing(false);
    setSeen(u.id);
    scroller.current?.scrollTo({
      y: k === 0 ? 0 : space.lg + pathTop.current + (tops.current.get(u.id) ?? 0),
      animated: true,
    });
  };

  const header = (
    <Header
      title={active?.title ?? 'Học'}
      streak={overview?.activeStreak ?? 0}
      xpToday={overview?.xpToday ?? 0}
      freezes={overview?.streakFreezes ?? 0}
      onSwitch={() => setSwitching(true)}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <View
        style={{
          paddingTop: insets.top + space.lg,
          paddingLeft: insets.left + layout.gutter,
          paddingRight: insets.right + layout.gutter,
        }}
      >
        <View style={[styles.top, { maxWidth: contentWidth.wide }]}>
          {header}
          {shown && (
            <UnitBanner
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
                  : `Chương ${shownIndex + 1} · ${unitProgress(shown)}`
              }
              onOpen={() => setListing(true)}
              onGuide={
                shown.guidebookMd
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
          void (await Promise.all([activeId ? path.refetch() : null, t.overview.refetch()]))
        }
      >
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
          <View testID="path" onLayout={(e) => (pathTop.current = e.nativeEvent.layout.y)}>
            <PathView
              path={path.data}
              mascot={pathMascot(overview, t.day)}
              onGuide={setGuide}
              onUnitLayout={(id, y) => tops.current.set(id, y)}
            />
          </View>
        )}
        <CourseSwitcher
          open={switching}
          onClose={() => setSwitching(false)}
          courses={list}
          activeId={activeId}
          onPick={(id) => patchPrefs.mutate({ activeCourseId: id })}
        />
        <Sheet open={listing} onClose={() => setListing(false)} title="Các chương">
          {listing && units && (
            <UnitList units={units} current={(learning?.unitIndex ?? 1) - 1} onPick={jump} />
          )}
        </Sheet>
        <GuideSheet guide={guide} onClose={() => setGuide(null)} />
      </Screen>
    </View>
  );
}

function Header({
  title,
  streak,
  xpToday,
  freezes,
  onSwitch,
}: {
  title: string;
  streak: number;
  xpToday: number;
  freezes: number;
  onSwitch: () => void;
}) {
  const p = usePalette();
  const balance = useCredits().data?.balance;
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
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <HeartsChip />
        {/* Người mới: "0 ngày" chỉ làm nản. */}
        {streak > 0 && (
          <StatChip
            icon="flame"
            value={`${streak} ngày liên tiếp`}
            label={`Chuỗi ${streak} ngày học`}
          />
        )}
        {xpToday > 0 && (
          <StatChip icon="bolt" value={`${xpToday} XP`} label={`Hôm nay được ${xpToday} XP`} />
        )}
        {balance !== undefined && (
          <StatChip
            icon="coins"
            value={creditText(balance)}
            label={`Còn ${creditText(balance)}. Mở để nạp`}
            onPress={() => router.push(routes.credits)}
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

type Guide = { title: string; md: string };

function PathView({
  path,
  mascot,
  onGuide,
  onUnitLayout,
}: {
  path: CoursePath;
  mascot: MascotState;
  onGuide: (guide: Guide) => void;
  onUnitLayout: (unitId: string, y: number) => void;
}) {
  const p = usePalette();
  const generate = useGenerateUnit(path.courseId);
  const costLabel = useCostLabel();
  const next = nextLessonId(path);
  const fresh = useFreshUnits(path);
  // Số thứ tự bài đánh liên tục qua các chương.
  const starts = path.units.map((_, k) =>
    path.units.slice(0, k).reduce((n, x) => n + x.lessons.length, 0),
  );
  return (
    <View style={{ gap: space.xl }}>
      {path.masteredAt && (
        <Card emphasis="strong" style={styles.celebrate}>
          <Mascot state="celebrate" size={MASCOT} />
          <View style={styles.row}>
            <Icon name="trophy" size={22} color={p.primary} weight="fill" />
            <Txt variant="heading">Đã thuộc tài liệu</Txt>
          </View>
          <Txt variant="caption" tone="subtle">
            {new Date(path.masteredAt).toLocaleDateString('vi-VN')}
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
          {/* Banner đã là tiêu đề của chương đầu; chương chưa sẵn sàng vẫn cần nút Tạo chương. */}
          {fresh.has(u.id) && (
            <PopIn style={styles.celebrate}>
              <Mascot state="celebrate" size={MASCOT} />
              <Txt variant="heading" accessibilityLiveRegion="polite">
                {`${u.title} đã sẵn sàng`}
              </Txt>
            </PopIn>
          )}
          {!(k === 0 && u.status === 'READY' && !u.generation) && (
            <UnitHeader
              title={u.title}
              done={u.completedCount}
              total={u.lessonCount}
              status={u.status}
              mastered={u.mastered}
              onGuidebook={
                u.guidebookMd ? () => onGuide({ title: u.title, md: u.guidebookMd! }) : undefined
              }
              onGenerate={u.id === 'default' ? undefined : () => generate.mutate(u.id)}
              generateLabel={costLabel('Tạo chương', 'UNIT')}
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
          <UnitChest courseId={path.courseId} unit={u} />
        </View>
      ))}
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
      chunkCount={totalChunks(docs.data?.documents)}
      documentsLoading={docs.isLoading}
      busy={false}
      onStarted={setJobId}
    />
  );
}

function GuideSheet({ guide, onClose }: { guide: Guide | null; onClose: () => void }) {
  const { tokens } = useMarkdown(guide?.md ?? '');
  return (
    <Sheet open={guide !== null} onClose={onClose} title={guide ? `Tóm tắt: ${guide.title}` : ''}>
      <Markdown tokens={tokens} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  top: { width: '100%', alignSelf: 'center', gap: space.md },
  celebrate: { alignItems: 'center', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nodeRow: { alignItems: 'center', justifyContent: 'center' },
  node: { alignItems: 'center', gap: space.xs },
  nodeName: { width: 160, textAlign: 'center' },
  mascot: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
