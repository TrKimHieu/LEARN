import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { IconButton } from './button';
import { Txt } from './text';

/** iOS không mở được Modal mới khi Modal cũ đang trượt xuống. */
export const SHEET_CLOSE_MS = 400;

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // Android không có sự kiện "Will".
    const when = Platform.OS === 'ios' ? 'Will' : 'Did';
    const subs = [
      Keyboard.addListener(`keyboard${when}Show`, () => setOpen(true)),
      Keyboard.addListener(`keyboard${when}Hide`, () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}

/**
 * Bảng trượt từ đáy: tiêu đề, nút đóng, nội dung cuộn được. Bỏ `title` là bảng ⋯: chỉ có thanh kéo,
 * nền chìm để các `MenuGroup` nổi lên.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  // Bảng phủ cả màn nên tự giữ lề đáy, kể cả khi màn bên dưới nhận lề 0 (`OfflineFrame`).
  const bottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  const keyboardOpen = useKeyboardOpen();
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      {/* Bảng có ô nhập: đẩy lên khi bàn phím mở. Android edge-to-edge cũng không tự co cửa sổ. */}
      <KeyboardAvoidingView style={styles.avoid} behavior="padding">
        <Pressable
          style={[styles.backdrop, { backgroundColor: p.overlay }]}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: title ? p.panel : p.app,
              borderColor: p.line,
              // Android tính cả bàn phím vào `insets.bottom`, mà KeyboardAvoidingView đã đẩy bảng lên rồi.
              paddingBottom: (keyboardOpen ? 0 : bottom) + space.lg,
            },
          ]}
        >
          {title ? (
            <View style={styles.head}>
              <Txt variant="heading" style={{ flex: 1 }}>
                {title}
              </Txt>
              <IconButton icon="x" label="Đóng" onPress={onClose} />
            </View>
          ) : (
            <Handle onClose={onClose} />
          )}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.md }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Thanh kéo: chạm hoặc vuốt xuống để đóng. */
function Handle({ onClose }: { onClose: () => void }) {
  const p = usePalette();
  const close = useRef(onClose);
  close.current = onClose;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 6,
      onPanResponderRelease: (_, g) => {
        if (g.dy > 24) close.current();
      },
    }),
  ).current;
  return (
    <View {...pan.panHandlers}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Đóng"
        style={styles.handle}
      >
        <View style={[styles.grip, { backgroundColor: p.lineStrong }]} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  avoid: { flex: 1 },
  backdrop: { flex: 1 },
  sheet: {
    maxHeight: '80%',
    gap: space.md,
    padding: space.lg,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  handle: {
    height: 44,
    marginTop: -space.lg,
    marginBottom: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grip: { width: 40, height: 4, borderRadius: 2 },
});
