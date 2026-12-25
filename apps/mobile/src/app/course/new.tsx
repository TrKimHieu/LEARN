import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ModalKeyboardFrame } from '@/components/keyboard-frame';
import { OncePopup } from '@/components/once-popup';
import { Button, Card, Field, Icon, InlineError, Screen, Txt } from '@/components/ui';
import { renameCourse, useCreateCourse } from '@/features/courses/courses-api';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { SourceSheet } from '@/features/import/components/source-sheet';
import { DropBox, ImportError } from '@/features/import/components/upload-files';
import { useImport } from '@/features/import/use-import';
import { usePatchPrefs } from '@/features/learning/path/path-api';
import { confirmDiscard, useUnsavedGuard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Tạo khoá bắt đầu từ tài liệu (G7 §5.3): chọn tệp → tên khoá tự điền → gửi.
 * Khoá chỉ được tạo lúc gửi; gửi lỗi thì giữ khoá, gửi lại không tạo khoá thứ hai.
 * `?courseId=`: thêm tài liệu vào khoá có sẵn — mở sẵn bảng chọn nguồn, không đặt tên.
 */
export default function NewCourseScreen() {
  const p = usePalette();
  const createCourse = useCreateCourse();
  const patchPrefs = usePatchPrefs();
  const existing = useLocalSearchParams<{ courseId?: string }>().courseId ?? null;
  const imp = useImport(
    existing ?? {
      create: (title) => createCourse.mutateAsync({ title, language: 'vi' }).then((c) => c.id),
      rename: renameCourse,
    },
  );
  const { state, courseId } = imp;

  // Thêm vào khoá có sẵn: mở sẵn bảng chọn nguồn khi vào màn.
  const [sourceOpen, setSourceOpen] = useState(Boolean(existing));

  // Tính cả `done`: từ lúc gửi xong tới lúc rời màn không chớp lại khung chọn tệp.
  const reviewing = ['review', 'sending', 'done'].includes(state.phase);
  const [edited, setEdited] = useState(false);
  const changeFile = async () => {
    if (edited && !(await confirmDiscard())) return;
    setEdited(false);
    imp.cancel();
    setSourceOpen(true);
  };
  // Trước effect chuyển màn bên dưới: gửi xong thì hết chặn rồi mới rời màn.
  useUnsavedGuard(edited && reviewing && state.phase !== 'done');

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

  return (
    <ModalKeyboardFrame>
      <Screen width="reading">
        {imp.element}
        <Txt variant="title">
          {existing ? tr('Thêm tài liệu vào khoá') : tr('Bắt đầu từ tài liệu')}
        </Txt>

        {reviewing ? (
          <View style={{ gap: space.md }}>
            {!existing && (
              <Field
                label={tr('Tên khoá')}
                value={imp.title}
                onChangeText={(v) => {
                  setEdited(true);
                  imp.setTitle(v);
                }}
                maxLength={200}
              />
            )}
            <Card style={styles.file}>
              <Icon name="file" size={24} color={p.fg} />
              <View style={{ flex: 1 }}>
                <Txt variant="smallStrong" numberOfLines={2}>
                  {imp.filename}
                </Txt>
                {/* Tệp không chia trang (Word, văn bản) thì `page` là null. */}
                {imp.pages[0]?.page != null && (
                  <Txt variant="caption" tone="subtle">
                    {`${imp.pages.length} trang`}
                  </Txt>
                )}
              </View>
            </Card>
            {imp.skippedPages > 0 && (
              <OncePopup
                icon="alert"
                title={tr('Bỏ qua {0} trang quét', imp.skippedPages)}
                message={tr('Bản này chưa có nhận dạng chữ. Cài bản đầy đủ để nhập các trang đó.')}
              />
            )}
          </View>
        ) : (
          <>
            <ImportError state={state} />
            <DropBox state={state} onPress={() => setSourceOpen(true)} />
          </>
        )}
      </Screen>
      {state.phase === 'extracting' && (
        <ActionBar>
          <Button
            label={tr('Dừng')}
            variant="secondary"
            size="lg"
            onPress={imp.cancel}
            style={{ flex: 1 }}
          />
        </ActionBar>
      )}
      {reviewing && (
        <ActionBar>
          <View style={{ flex: 1, gap: space.sm }}>
            {imp.error && <InlineError>{imp.error}</InlineError>}
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Button
                label={tr('Đổi tệp')}
                variant="secondary"
                size="lg"
                disabled={state.phase !== 'review'}
                onPress={() => void changeFile()}
              />
              <Button
                label={existing ? tr('Thêm vào khoá') : tr('Tạo khoá')}
                size="lg"
                disabled={state.phase === 'review' && !imp.canSend}
                loading={state.phase !== 'review'}
                onPress={imp.send}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </ActionBar>
      )}
      <SourceSheet open={sourceOpen} onClose={() => setSourceOpen(false)} imp={imp} />
    </ModalKeyboardFrame>
  );
}

const styles = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
