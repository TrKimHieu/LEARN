import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TIMING } from '@/theme/motion';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { IconButton } from './button';
import { Txt } from './text';
import { tr } from '@/i18n';

/** iOS không mở được Modal mới khi Modal cũ đang trượt xuống. */
export const SHEET_CLOSE_MS = 400;

/** Thả tay quá quãng này, hoặc hất nhanh hơn tốc độ này, là đóng bảng. */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 800;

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
  const layout = useLayout();
  const keyboardOpen = useKeyboardOpen();
  const dy = useSharedValue(0);
  useEffect(() => {
    if (open) dy.set(0);
  }, [open, dy]);
  const drag = usePanGesture({
    testID: 'sheet-drag',
    activeOffsetY: 6,
    onUpdate: (e) => {
      'worklet';
      dy.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      const close =
        !e.canceled && (e.translationY > CLOSE_DISTANCE || e.velocityY > CLOSE_VELOCITY);
      if (close) scheduleOnRN(onClose);
      // Người dùng chọn ở lại (chữ chưa lưu) thì bảng tự về chỗ cũ.
      dy.set(withDelay(close ? SHEET_CLOSE_MS : 0, withTiming(0, TIMING.base)));
    },
  });
  const dragged = useAnimatedStyle(() => ({ transform: [{ translateY: dy.get() }] }));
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
      {/* Lớp phủ nằm dưới cả bảng, để kéo bảng xuống không hở nền sáng. */}
      <GestureHandlerRootView style={[styles.avoid, { backgroundColor: p.overlay }]}>
        <KeyboardAvoidingView style={styles.avoid} behavior="padding">
          <Pressable
            style={styles.backdrop}
            onPress={onClose}
            accessible={false}
            importantForAccessibility="no"
          />
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                ...(layout.shortHeight && { maxHeight: '92%' as const }),
                backgroundColor: title ? p.panel : p.app,
                borderColor: p.line,
                // Android tính cả bàn phím vào `insets.bottom`, mà KeyboardAvoidingView đã đẩy bảng lên rồi.
                paddingBottom: (keyboardOpen ? 0 : bottom) + space.lg,
              },
              dragged,
            ]}
          >
            <GestureDetector gesture={drag}>
              {title ? (
                <View style={styles.head}>
                  <Txt variant="heading" style={{ flex: 1 }}>
                    {title}
                  </Txt>
                  <IconButton icon="x" label={tr('Đóng')} onPress={onClose} />
                </View>
              ) : (
                <Handle onClose={onClose} />
              )}
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: space.md }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Thanh kéo: chạm để đóng; kéo xuống do bảng bên ngoài bắt. */
function Handle({ onClose }: { onClose: () => void }) {
  const p = usePalette();
  return (
    <View>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={tr('Đóng')}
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
    // Máy tính bảng và điện thoại xoay ngang: bảng gọn giữa màn, không kéo hết bề ngang.
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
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
