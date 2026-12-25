import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import type { SubmissionResult } from '@/contracts';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  MenuGroup,
  MenuItem,
  Sheet,
} from '@/components/ui';
import type { AnswerState } from '@/features/exercises/answers';
import { ExerciseSession } from '@/features/exercises/components/exercise-session';
import { QuickSession, type QuickSummary } from '@/features/exercises/components/quick-session';
import { ResultView } from '@/features/exercises/components/result-view';
import { useExercise, useGradesOffline } from '@/features/exercises/exercises-api';
import { useLessons } from '@/features/learning/learning-api';
import { useCoursePath } from '@/features/learning/path/path-api';
import { courseFinished } from '@/features/learning/path/path-logic';
import { errorDetail, errorText, isNotFound } from '@/lib/api-client';
import { useIsOnline } from '@/lib/offline/network';
import { routes } from '@/lib/routes';
import { confirmDiscard, STOP_PRACTICE } from '@/lib/use-unsaved';
import { tr } from '@/i18n';

export default function PracticeScreen() {
  const {
    courseId,
    lessonId,
    exercise: exerciseParam,
  } = useLocalSearchParams<{
    courseId: string;
    lessonId: string;
    exercise?: string;
  }>();
  const exercise = useExercise(lessonId, exerciseParam ?? '');
  const lessons = useLessons(courseId);
  // Bài tập đang mở nằm trong params: deep link hay quay lại vẫn đúng bài tập.
  const openExercise = (id: string) => router.setParams({ exercise: id });
  const online = useIsOnline();
  // Mặc định chấm từng câu (spec web 4.4); "Làm kiểu kiểm tra" giữ giao diện làm hết rồi nộp.
  // Chốt lúc mở màn: mạng chập chờn giữa chừng không được thay phiên, mất câu trả lời.
  const gradesOffline = useGradesOffline(courseId);
  const [mode, setMode] = useState<'quick' | 'exam'>(online || gradesOffline ? 'quick' : 'exam');
  const [run, setRun] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [quick, setQuick] = useState<{
    exerciseId: string;
    result: SubmissionResult | undefined;
    answers: AnswerState;
    summary: QuickSummary;
  } | null>(null);

  // Vào từ tab Tiến độ thì chưa có màn bài học bên dưới để lùi về.
  const toLesson = () => router.dismissTo(routes.lesson(courseId, lessonId));
  const list = lessons.data?.lessons ?? [];
  const lessonIndex = list.findIndex((l) => l.id === lessonId);
  const next = lessonIndex >= 0 ? list[lessonIndex + 1] : undefined;
  const nextLesson = next && {
    title: next.title,
    open: () => {
      // Thay cả cặp bài học + bài tập: Back từ bài mới về khoá học, không về bài tập cũ.
      router.dismiss(2);
      router.push(routes.lesson(courseId, next.id));
    },
  };

  // Chỉ chúc mừng khi khoá vừa hết trong phiên này, không phải mỗi lần ôn lại khoá đã xong.
  const path = useCoursePath(courseId).data;
  const finished = path && courseFinished(path);
  const [finishedBefore, setFinishedBefore] = useState(finished);
  if (finishedBefore === undefined && finished !== undefined) setFinishedBefore(finished);
  /** Có khi cần báo hoàn tất khoá; gọi là đã xem. */
  const onCourseDone =
    finished && finishedBefore === false ? () => setFinishedBefore(true) : undefined;

  if (exercise.isLoading) {
    return (
      <Screen width="reading">
        <LoadingState rows={4} height={120} label={tr('Đang tải bài tập')} />
      </Screen>
    );
  }

  // Mất mạng mà bài chưa có trên máy: React Query tạm dừng, không báo lỗi cũng không có dữ liệu.
  if (!exercise.data) {
    return (
      <Screen width="reading">
        {isNotFound(exercise.error) && exerciseParam ? (
          <EmptyState
            title={tr('Không tìm thấy bài tập này')}
            description={tr('Đường dẫn có thể đã cũ. Mở bài tập đầu tiên của bài học để làm tiếp.')}
            action={{
              label: tr('Mở bài tập đầu tiên'),
              onPress: () => router.setParams({ exercise: '' }),
            }}
          />
        ) : isNotFound(exercise.error) ? (
          <EmptyState
            title={tr('Bài học này chưa có bài tập')}
            action={{ label: tr('Về bài học'), onPress: toLesson }}
          />
        ) : (
          <ErrorState
            title={tr('Không tải được bài tập')}
            description={errorText(exercise.error, tr('Vui lòng thử lại.'))}
            detail={errorDetail(exercise.error)}
            onRetry={() => void exercise.refetch()}
          />
        )}
      </Screen>
    );
  }

  const data = exercise.data;

  // Phiên chấm từng câu xong: màn kết quả chung, "Làm lại" mở một phiên chấm từng câu mới.
  if (quick?.exerciseId === data.id) {
    if (!quick.result) {
      return (
        <Screen width="reading">
          <Stack.Screen options={{ headerShown: true }} />
          <EmptyState
            title={tr('Đã lưu bài làm')}
            description={tr('Bài nộp sẽ gửi khi có mạng; điểm hiện sau đó.')}
            action={{ label: tr('Về bài học'), onPress: toLesson }}
          />
        </Screen>
      );
    }
    return (
      <>
        <ResultView
          ownHeader
          courseId={courseId}
          data={data}
          result={quick.result}
          answers={quick.answers}
          nextLesson={nextLesson}
          onCourseDone={onCourseDone}
          summary={summaryText(quick.summary)}
          lessonId={lessonId}
          onRetry={() => {
            setQuick(null);
            setRun((n) => n + 1);
          }}
          onOpenExercise={(id) => {
            setQuick(null);
            openExercise(id);
          }}
        />
      </>
    );
  }

  const examMode = async () => {
    setMenuOpen(false);
    if (!dirty || (await confirmDiscard(STOP_PRACTICE))) setMode('exam');
  };
  if (mode === 'quick') {
    return (
      <>
        <QuickSession
          key={`${data.id}:${run}`}
          courseId={courseId}
          lessonId={lessonId}
          data={data}
          onMenu={(started) => {
            setDirty(started);
            setMenuOpen(true);
          }}
          onFinished={(result, answers, summary) =>
            setQuick({ exerciseId: data.id, result, answers, summary })
          }
        />
        <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
          <MenuGroup>
            <MenuItem
              icon="book-check"
              label={tr('Làm kiểu kiểm tra')}
              onPress={() => void examMode()}
            />
          </MenuGroup>
        </Sheet>
      </>
    );
  }

  // `key`: đổi bài tập là một phiên làm bài mới, câu trả lời của bài trước không sót lại.
  return (
    <>
      <Stack.Screen options={{ headerShown: true }} />
      <ExerciseSession
        key={data.id}
        courseId={courseId}
        lessonId={lessonId}
        data={data}
        nextLesson={nextLesson}
        onCourseDone={onCourseDone}
        onOpenExercise={openExercise}
      />
    </>
  );
}

function summaryText(s: QuickSummary): string {
  const minutes = Math.max(1, Math.round(s.durationMs / 60_000));
  return tr('Chuỗi đúng dài nhất {0} · {1} phút', s.bestStreak, minutes);
}
