import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Field, Icon, InlineError, Screen, Sheet, Txt } from '@/components/ui';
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
  {
    key: 'file',
    label: 'Tệp hoặc Google Drive',
    hint: 'PDF, Word, PowerPoint, văn bản — trong máy, thẻ nhớ hoặc Drive',
    icon: require('../../../assets/import/document-icon.png'),
  },
  {
    key: 'library',
    label: 'Thư viện ảnh',
    hint: 'Ảnh chụp trang sách, slide — đọc chữ bằng OCR',
    icon: require('../../../assets/import/gallery.png'),
  },
  {
    key: 'camera',
    label: 'Chụp ảnh',
    hint: 'Chụp trang tài liệu ngay — đọc chữ bằng OCR',
    icon: require('../../../assets/import/camera-icon.png'),
  },
  { key: 'link', label: 'Link bài viết', hint: 'Bài viết công khai trên web', icon: null },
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
  /** Đang gõ link trong bảng chọn nguồn; null = đang ở danh sách nguồn. */
  const [link, setLink] = useState<string | null>(null);
  const closeSources = () => {
    setSourceOpen(false);
    setLink(null);
  };
  const pick = (key: (typeof SOURCES)[number]['key']) => {
    if (key === 'link') return setLink('');
    setSourceOpen(false);
    if (key === 'camera') void imp.startCamera();
    else if (key === 'library') void imp.startLibrary();
    else void imp.start();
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
      <Sheet open={sourceOpen} onClose={closeSources} title="Thêm tài liệu">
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
              onPress={() => {
                closeSources();
                void imp.startUrl(articleUrl(link)!);
              }}
            />
          </>
        )}
        {link === null &&
          SOURCES.map((src) => (
            <Pressable
              key={src.key}
              onPress={() => pick(src.key)}
              accessibilityRole="button"
              accessibilityLabel={src.label}
              accessibilityHint={src.hint}
              style={({ pressed }) => [
                styles.source,
                { borderColor: p.line, backgroundColor: pressed ? p.brandSoft : p.panel },
              ]}
            >
              {src.icon ? (
                <Image source={src.icon} style={{ width: 36, height: 36 }} resizeMode="contain" />
              ) : (
                <Icon name="link" size={36} color={p.fg} />
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong">{src.label}</Txt>
                <Txt variant="caption" tone="subtle">
                  {src.hint}
                </Txt>
              </View>
              <Icon name="chevron-right" size={18} color={p.fgSubtle} />
            </Pressable>
          ))}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  source: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderWidth: 1,
    borderRadius: radius.control,
  },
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
