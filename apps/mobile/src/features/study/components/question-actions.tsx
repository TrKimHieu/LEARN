import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from '@/components/ui';
import type { Question } from '@/features/exercises/answers';
import { errorText } from '@/lib/api-client';
import { playFeedback } from '@/lib/feedback';
import { routes } from '@/lib/routes';
import { findBookmark, useBookmarks, useRemoveBookmark, useSaveBookmark } from '../study-api';
import { SaveSheet, type SaveTarget } from './save-sheet';
import { tr } from '@/i18n';

/** Hai nút cạnh kết quả một câu: lưu (một chạm) và báo lỗi. Lỗi mạng báo qua `onError`. */
export function QuestionActions({
  lessonId,
  question,
  onError,
}: {
  lessonId: string;
  question: Question;
  onError: (message: string | null) => void;
}) {
  const saved = findBookmark(useBookmarks().data?.bookmarks, lessonId, question.id);
  const save = useSaveBookmark();
  const remove = useRemoveBookmark();
  const [sheet, setSheet] = useState<SaveTarget | null>(null);
  // Đổi icon ngay khi bấm, không đợi máy chủ.
  const on = save.isPending || (Boolean(saved) && !remove.isPending);

  function toggle() {
    if (save.isPending || remove.isPending) return;
    onError(null);
    const target = { lessonId, questionId: question.id };
    // Bỏ lưu là mất luôn ghi chú: mở bảng để người học thấy ghi chú trước khi bỏ.
    if (saved?.note) {
      setSheet(target);
      return;
    }
    playFeedback('select');
    const options = {
      onError: (e: Error) =>
        onError(
          errorText(
            e,
            saved
              ? tr('Chưa bỏ lưu được, vui lòng thử lại.')
              : tr('Chưa lưu được, vui lòng thử lại.'),
          ),
        ),
    };
    if (saved) remove.mutate(saved.id, options);
    else save.mutate(target, options);
  }

  return (
    <View style={styles.row}>
      <IconButton
        icon="bookmark"
        label={on ? tr('Bỏ lưu câu này') : tr('Lưu câu này')}
        filled={on}
        onPress={toggle}
      />
      <IconButton
        icon="flag"
        label={tr('Báo lỗi câu này')}
        onPress={() => router.push(routes.reportQuestion(lessonId, question.prompt))}
      />
      <SaveSheet target={sheet} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
