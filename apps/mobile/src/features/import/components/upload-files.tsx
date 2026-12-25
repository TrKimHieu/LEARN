import { ActivityIndicator, Linking, Pressable, StyleSheet } from 'react-native';
import { Button, Card, Icon, IconButton, InlineError, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import type { ImportedText, ImportState, useImport } from '../use-import';
import { tr } from '@/i18n';

/** Khung nét đứt bấm để chọn tài liệu; đang đọc thì hiện tiến độ ngay trong khung. */
export function DropBox({ state, onPress }: { state: ImportState; onPress: () => void }) {
  const p = usePalette();
  const busy = state.phase === 'picking' || state.phase === 'extracting';
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={tr('Chọn tệp')}
      accessibilityState={{ busy }}
      style={[styles.drop, { borderColor: p.primary, backgroundColor: p.brandSoft }]}
    >
      {busy ? (
        <ActivityIndicator size="large" color={p.primary} />
      ) : (
        <Icon name="upload" size={32} color={p.primary} />
      )}
      <Txt variant="heading" style={{ color: p.primary, textAlign: 'center' }}>
        {state.phase === 'extracting' ? state.label : busy ? tr('Đang mở…') : tr('Chọn tệp')}
      </Txt>
      {!busy && (
        <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
          {tr('PDF, Word, PowerPoint, ảnh chụp trang sách, văn bản hoặc link bài viết')}
        </Txt>
      )}
    </Pressable>
  );
}

/** Lỗi đọc tài liệu, kèm nút mở Cài đặt khi quyền bị chặn hẳn. */
export function ImportError({ state }: { state: ImportState }) {
  if (state.phase !== 'error') return null;
  return (
    <>
      <InlineError>{state.message}</InlineError>
      {state.needsSettings && (
        <Button
          label={tr('Mở Cài đặt')}
          variant="secondary"
          onPress={() => void Linking.openSettings()}
        />
      )}
    </>
  );
}

/** Danh sách tài liệu vừa thêm để tạo thẻ; chưa có gì hoặc đang đọc thì là khung chọn tệp. */
export function UploadFiles({
  imp,
  files,
  reading,
  full,
  onAdd,
  onRemove,
}: {
  imp: Pick<ReturnType<typeof useImport>, 'state' | 'error'>;
  files: ImportedText[];
  reading: boolean;
  /** Đủ số tài liệu tối đa. */
  full: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  const p = usePalette();
  return (
    <>
      <ImportError state={imp.state} />
      {imp.error && <InlineError>{imp.error}</InlineError>}
      {files.map((f, i) => (
        <Card key={`${i}-${f.name}`} style={styles.file}>
          <Icon name="file" size={24} color={p.fg} />
          <Txt variant="smallStrong" numberOfLines={2} style={{ flex: 1 }}>
            {f.name}
          </Txt>
          <IconButton icon="x" label={tr('Bỏ {0}', f.name)} onPress={() => onRemove(i)} />
        </Card>
      ))}
      {files.length === 0 || reading ? (
        <DropBox state={imp.state} onPress={onAdd} />
      ) : (
        !full && (
          <Button
            label={tr('Thêm tài liệu')}
            icon="plus"
            variant="secondary"
            fullWidth
            onPress={onAdd}
          />
        )
      )}
    </>
  );
}

const styles = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  drop: {
    flexGrow: 1,
    minHeight: 200,
    maxHeight: 320,
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xxl,
    paddingHorizontal: space.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.card,
  },
});
