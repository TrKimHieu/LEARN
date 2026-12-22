import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { IconButton } from './button';
import { Txt } from './text';

/** Bảng trượt từ đáy (cùng kiểu `CreateSheet`): tiêu đề, nút đóng, nội dung cuộn được. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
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
              backgroundColor: p.panel,
              borderColor: p.line,
              paddingBottom: insets.bottom + space.lg,
            },
          ]}
        >
          <View style={styles.head}>
            <Txt variant="heading" style={{ flex: 1 }}>
              {title}
            </Txt>
            <IconButton icon="x" label="Đóng" onPress={onClose} size={44} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space.md }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
});
