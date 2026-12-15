import { useState } from 'react';
import { Image, Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { Button, InlineError, Notice, Txt } from '@/components/ui';
import { ALL_ORIENTATIONS } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { ImportReview } from '@/features/import/components/import-review';
import { useImport } from '@/features/import/use-import';

type PickAction = 'file' | 'camera' | 'library';

const ICON_FILE = require('../../../../assets/import/document-icon.png');
const ICON_CAMERA = require('../../../../assets/import/camera-icon.png');
const ICON_GALLERY = require('../../../../assets/import/gallery.png');

/** Nhập tài liệu: trích chữ ngay trên máy, chỉ gửi văn bản lên server. */
export function DocumentUpload({ courseId }: { courseId: string }) {
  const p = usePalette();
  const { height: winH } = useWindowDimensions();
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

  const sheetH = Math.max(160, Math.round(winH * 0.2));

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
          {state.phase === 'extracting' && <Button label="Huỷ" variant="ghost" onPress={imp.cancel} fullWidth />}
        </>
      )}

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
        supportedOrientations={ALL_ORIENTATIONS}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: p.overlay }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Đóng" />
          <View
            style={{
              minHeight: sheetH,
              backgroundColor: p.panel,
              paddingHorizontal: space.lg,
              paddingTop: space.md,
              paddingBottom: space.lg,
              borderTopLeftRadius: radius.panel,
              borderTopRightRadius: radius.panel,
              gap: space.sm,
            }}
          >
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: p.line, marginBottom: space.xs }} />
              <Txt variant="bodyStrong">Nhập tài liệu</Txt>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', gap: space.sm, paddingTop: space.xs }}>
              <ActionItem icon={ICON_FILE} label="Tải tài liệu" onPress={() => run('file')} />
              <ActionItem icon={ICON_CAMERA} label="Máy ảnh" onPress={() => run('camera')} />
              <ActionItem icon={ICON_GALLERY} label="Thư viện" onPress={() => run('library')} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ActionItem({ icon, label, onPress }: { icon: number; label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        gap: space.xs,
        paddingVertical: space.sm,
        paddingHorizontal: space.xs,
        borderRadius: radius.control,
        backgroundColor: pressed ? p.muted : 'transparent',
      })}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radius.control,
          backgroundColor: p.panel2,
          borderWidth: 1,
          borderColor: p.line,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image source={icon} style={{ width: 32, height: 32 }} resizeMode="contain" />
      </View>
      <Txt variant="caption" style={{ textAlign: 'center' }}>{label}</Txt>
    </Pressable>
  );
}
