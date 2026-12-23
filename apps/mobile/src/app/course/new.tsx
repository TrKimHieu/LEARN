import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  Button,
  Field,
  Icon,
  IconTile,
  InlineError,
  Screen,
  Sheet,
  SHEET_CLOSE_MS,
  TileRow,
  Txt,
} from '@/components/ui';
import { useCreateCourse } from '@/features/courses/courses-api';
import { ImportReview } from '@/features/import/components/import-review';
import { useImport } from '@/features/import/use-import';
import { usePatchPrefs } from '@/features/learning/path/path-api';
import { useUnsavedGuard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Tạo khoá bắt đầu từ tài liệu (G7 §5.3): chọn tệp → xem chữ đã trích, tên khoá tự điền → gửi.
 * Khoá chỉ được tạo lúc gửi; gửi lỗi thì giữ khoá, gửi lại không tạo khoá thứ hai.
 * `?courseId=`: thêm tài liệu vào khoá có sẵn — mở sẵn bảng chọn nguồn, không đặt tên.
 */
const SOURCES = [
  { key: 'file', text: 'Tệp', label: 'Tệp hoặc Google Drive', icon: 'file' },
  { key: 'library', text: 'Ảnh', label: 'Thư viện ảnh', icon: 'image' },
  { key: 'camera', text: 'Chụp', label: 'Chụp ảnh', icon: 'camera' },
  { key: 'link', text: 'Link', label: 'Link bài viết', icon: 'link' },
] as const;

/** Dán cả link hay chỉ gõ tên miền đều được; `http://` nâng lên `https://` vì máy chủ chỉ đọc HTTPS. */
function articleUrl(input: string): string | null {
  const url = `https://${input.trim().replace(/^https?:\/\//i, '')}`;
  return /^https:\/\/[^\s/]+\.[^\s/]+\S*$/.test(url) ? url : null;
}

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

  // Thêm vào khoá có sẵn: mở sẵn bảng chọn nguồn khi vào màn.
  const [sourceOpen, setSourceOpen] = useState(Boolean(existing));
  /** Đang gõ link; null = chưa chọn nguồn Link. */
  const [link, setLink] = useState<string | null>(null);
  const closeSources = () => {
    setSourceOpen(false);
    setLink(null);
  };
  /** Đợi bảng đóng hẳn: iOS không mở được bộ chọn tệp hay camera khi bảng còn đang trượt xuống. */
  const afterClose = (run: () => unknown) => {
    closeSources();
    setTimeout(() => void run(), SHEET_CLOSE_MS);
  };
  const pick = (key: (typeof SOURCES)[number]['key']) => {
    if (key === 'link') return setLink((v) => (v === null ? '' : null));
    afterClose(
      key === 'camera' ? imp.startCamera : key === 'library' ? imp.startLibrary : imp.start,
    );
  };

  const reviewing = state.phase === 'review' || state.phase === 'sending';
  // Trước effect chuyển màn bên dưới: gửi xong thì hết chặn rồi mới rời màn.
  useUnsavedGuard(reviewing);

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
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen width="reading">
        {imp.element}
        <Txt variant="title">{existing ? 'Thêm tài liệu vào khoá' : 'Bắt đầu từ tài liệu'}</Txt>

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
            {state.phase === 'error' && state.needsSettings && (
              <Button
                label="Mở Cài đặt"
                variant="secondary"
                onPress={() => void Linking.openSettings()}
              />
            )}
            <Pressable
              onPress={() => setSourceOpen(true)}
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
              <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
                PDF, Word, PowerPoint, ảnh chụp trang sách, văn bản hoặc link bài viết
              </Txt>
            </Pressable>
          </>
        )}
      </Screen>
      <Sheet open={sourceOpen} onClose={closeSources}>
        <TileRow>
          {SOURCES.map((src) => (
            <IconTile
              key={src.key}
              icon={src.icon}
              text={src.text}
              label={src.label}
              active={src.key === 'link' && link !== null}
              onPress={() => pick(src.key)}
            />
          ))}
        </TileRow>
        {link !== null && (
          <>
            <Field
              label="Link bài viết"
              value={link}
              onChangeText={setLink}
              placeholder="https://"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
            />
            <Button
              label="Đọc bài viết"
              fullWidth
              disabled={!articleUrl(link)}
              onPress={() => afterClose(() => imp.startUrl(articleUrl(link)!))}
            />
          </>
        )}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  drop: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xxl,
    paddingHorizontal: space.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.card,
  },
});
