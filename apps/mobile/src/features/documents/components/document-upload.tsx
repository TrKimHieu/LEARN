import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Button, Card, InlineError, Notice, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { ImportReview } from '@/features/import/components/import-review';
import { useImport } from '@/features/import/use-import';

type PickAction = 'file' | 'camera' | 'library';

/** Nhập tài liệu: trích chữ ngay trên máy, chỉ gửi văn bản lên server. */
export function DocumentUpload({ courseId }: { courseId: string }) {
  const p = usePalette();
  const imp = useImport(courseId);
  const { state } = imp;
  const busy = state.phase === 'picking' || state.phase === 'extracting';
  const [open, setOpen] = useState(false);

  const run = (action: PickAction) => {
    setOpen(false);
    if (action === 'camera') void imp.startCamera();
    else if (action === 'library') void imp.startLibrary();
    else void imp.start();
  };

  return (
    <View style={{ gap: space.md }}>
      {imp.element}
      {(state.phase === 'review' || state.phase === 'sending') && (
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
      )}
      {(state.phase === 'idle' || state.phase === 'picking' || state.phase === 'extracting' || state.phase === 'error' || state.phase === 'done') && (
        <>
          {state.phase === 'done' && (
            <Notice icon="check">
              <Txt variant="small">Đã thêm tài liệu.</Txt>
            </Notice>
          )}
          {state.phase === 'error' && <InlineError>{state.message}</InlineError>}
          <Button
            label={state.phase === 'extracting' ? state.label : 'Nhập tài liệu'}
            icon="upload"
            variant="secondary"
            onPress={() => setOpen(true)}
            loading={busy}
            fullWidth
          />
        </>
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: p.overlay }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Đóng" />
          <View style={{ backgroundColor: p.panel, padding: space.lg, paddingBottom: space.xl, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, gap: space.sm }}>
            <Txt variant="heading" style={{ marginBottom: space.xs }}>Nhập tài liệu</Txt>
            <Txt variant="small" tone="subtle" style={{ marginBottom: space.sm }}>
              Chọn nguồn để trích chữ tại máy.
            </Txt>
            <ActionRow label="Tải file tài liệu" hint="PDF, Word, PowerPoint, ảnh hoặc văn bản" onPress={() => run('file')} />
            <ActionRow label="Camera" hint="Chụp ảnh rồi nhận dạng chữ" onPress={() => run('camera')} />
            <ActionRow label="Thư viện ảnh" hint="Chọn một hoặc nhiều ảnh để nhận dạng chữ" onPress={() => run('library')} />
            <Button label="Hủy" variant="ghost" onPress={() => setOpen(false)} fullWidth />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ActionRow({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: space.md,
        paddingHorizontal: space.md,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: p.line,
        backgroundColor: pressed ? p.muted : p.panel2,
        gap: 2,
      })}
    >
      <Txt variant="bodyStrong">{label}</Txt>
      <Txt variant="caption" tone="subtle">{hint}</Txt>
    </Pressable>
  );
}

