import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ModalKeyboardFrame } from '@/components/keyboard-frame';
import { Button, ErrorState, Field, InlineError, LoadingState, Screen } from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { useLesson, usePatchLesson } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { useUnsavedGuard } from '@/lib/use-unsaved';
import { tr } from '@/i18n';

/** Ràng buộc của `patchLessonSchema` trong contracts. */
const TITLE_MIN = 5;
const CONTENT_MIN = 10;
const MAX = { title: 200, summary: 500, content: 12_000 };

/** Sửa nội dung bài học — user story C-01, modal (tác vụ tạm thời, cần tập trung). */
export default function EditLessonScreen() {
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const lesson = useLesson(courseId, lessonId);
  const patch = usePatchLesson(courseId, lessonId);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (lesson.data && !loaded) {
      setTitle(lesson.data.title);
      setSummary(lesson.data.summary ?? '');
      setContent(lesson.data.contentMd);
      setLoaded(true);
    }
  }, [lesson.data, loaded]);

  const [saved, setSaved] = useState(false);
  const dirty =
    loaded &&
    !saved &&
    (title !== lesson.data?.title ||
      summary !== (lesson.data?.summary ?? '') ||
      content !== lesson.data?.contentMd);
  useUnsavedGuard(dirty);
  // Lùi sau khi hộp chặn rời màn đã tắt.
  useEffect(() => {
    if (saved) router.back();
  }, [saved]);

  const titleTooShort = title.trim().length < TITLE_MIN;
  const contentTooShort = content.trim().length < CONTENT_MIN;

  async function save() {
    try {
      await patch.mutateAsync({
        title: title.trim(),
        summary: summary.trim() || null,
        contentMd: content,
      });
      setSaved(true);
    } catch {
      // Lỗi hiện bên dưới qua `patch.error`.
    }
  }

  if (lesson.isLoading) {
    return (
      <Screen width="reading">
        <LoadingState rows={3} height={80} label={tr('Đang tải bài học')} />
      </Screen>
    );
  }
  if (!lesson.data) {
    return (
      <Screen width="reading">
        <ErrorState
          title={tr('Không tải được bài học')}
          description={errorText(lesson.error, tr('Vui lòng thử lại.'))}
          detail={errorDetail(lesson.error)}
          onRetry={() => void lesson.refetch()}
        />
      </Screen>
    );
  }

  return (
    <ModalKeyboardFrame>
      <Screen width="reading">
        <Field
          label={tr('Tiêu đề')}
          value={title}
          onChangeText={setTitle}
          maxLength={MAX.title}
          error={titleTooShort ? tr('Tiêu đề cần ít nhất {0} ký tự.', TITLE_MIN) : undefined}
        />
        <Field
          label={tr('Tóm tắt')}
          value={summary}
          onChangeText={setSummary}
          maxLength={MAX.summary}
          multiline
        />
        <Field
          label={tr('Nội dung')}
          value={content}
          onChangeText={setContent}
          maxLength={MAX.content}
          error={contentTooShort ? tr('Nội dung cần ít nhất {0} ký tự.', CONTENT_MIN) : undefined}
          multiline
          mono
          autoCapitalize="none"
          autoCorrect={false}
          style={{ minHeight: 320 }}
        />
        {patch.isError && (
          <InlineError>
            {errorText(patch.error, tr('Không lưu được, vui lòng thử lại.'))}
          </InlineError>
        )}
      </Screen>
      <ActionBar>
        <Button
          label={patch.isPending ? tr('Đang lưu…') : tr('Lưu thay đổi')}
          size="lg"
          style={{ flex: 1 }}
          loading={patch.isPending}
          disabled={titleTooShort || contentTooShort}
          onPress={() => void save()}
        />
      </ActionBar>
    </ModalKeyboardFrame>
  );
}
