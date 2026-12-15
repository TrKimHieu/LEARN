import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, Field, Icon, InlineError, Screen, Txt } from '@/components/ui';
import { useCreateCourse } from '@/features/courses/courses-api';
import { ImportReview } from '@/features/import/components/import-review';
import { useImport } from '@/features/import/use-import';
import { usePatchPrefs } from '@/features/learning/path/path-api';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Tạo khoá bắt đầu từ tài liệu (G7 §5.3): chọn tệp → xem chữ đã trích, tên khoá tự điền → gửi.
 * Khoá chỉ được tạo lúc gửi; gửi lỗi thì giữ khoá, gửi lại không tạo khoá thứ hai.
 * `?courseId=`: thêm tài liệu vào khoá có sẵn (bảng đổi khoá) — mở trình chọn tệp ngay, không đặt tên.
 */
export default function NewCourseScreen() {
  const p = usePalette();
  const createCourse = useCreateCourse();
  const patchPrefs = usePatchPrefs();
  const existing = useLocalSearchParams<{ courseId?: string }>().courseId ?? null;
  const imp = useImport(
    existing ?? {
      create: (title) => createCourse.mutateAsync({ title, language: 'vi' }).then((c) => c.id),
    },
  );
  const { state, courseId } = imp;
  const busy = state.phase === 'picking' || state.phase === 'extracting';

  // Thêm vào khoá có sẵn: mở trình chọn tệp ngay khi vào màn.
  useEffect(() => {
    if (existing) void imp.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.phase !== 'done' || !courseId) return;
    if (existing) {
      router.back();
      return;
    }
    patchPrefs.mutate({ activeCourseId: courseId });
    router.replace('/');
    // patchPrefs đổi danh tính mỗi lần render; chỉ chạy khi vừa gửi xong.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, courseId]);

  const reviewing = state.phase === 'review' || state.phase === 'sending';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen width="reading">
        {imp.element}
        <Txt variant="title">{existing ? 'Thêm tài liệu vào khoá' : 'Bắt đầu từ tài liệu'}</Txt>
        <Txt variant="small" tone="subtle">
          AI sẽ chia tài liệu thành bài học ngắn và câu hỏi. Chữ được đọc ngay trên máy, chỉ văn bản
          được gửi đi.
        </Txt>

        {reviewing ? (
          <View style={{ gap: space.md }}>
            {!existing && (
              <Field
                label="Tên khoá"
                value={imp.title}
                onChangeText={imp.setTitle}
                maxLength={200}
              />
            )}
            <ImportReview
              filename={imp.filename}
              onFilename={imp.setFilename}
              pages={imp.pages}
              onPageText={imp.setPageText}
              chars={imp.chars}
              skippedPages={imp.skippedPages}
              error={imp.error}
              sending={state.phase === 'sending'}
              canSend={imp.canSend}
              onSend={imp.send}
              onCancel={imp.cancel}
            />
          </View>
        ) : (
          <>
            {state.phase === 'error' && <InlineError>{state.message}</InlineError>}
            <Pressable
              onPress={imp.start}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Chọn tệp"
              accessibilityState={{ busy }}
              style={[styles.drop, { borderColor: p.primary, backgroundColor: p.brandSoft }]}
            >
              <Icon name="upload" size={32} color={p.primary} />
              <Txt variant="heading" style={{ color: p.primary }}>
                {state.phase === 'extracting' ? state.label : busy ? 'Đang mở…' : 'Chọn tệp'}
              </Txt>
              <Txt variant="caption" tone="subtle">
                PDF, Word, PowerPoint, ảnh chụp trang sách hoặc văn bản
              </Txt>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button
                label="Chụp ảnh"
                variant="secondary"
                disabled={busy}
                onPress={() => void imp.startCamera()}
                style={{ flex: 1 }}
              />
              <Button
                label="Thư viện ảnh"
                variant="secondary"
                disabled={busy}
                onPress={() => void imp.startLibrary()}
                style={{ flex: 1 }}
              />
            </View>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  drop: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xxl,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.card,
  },
});
