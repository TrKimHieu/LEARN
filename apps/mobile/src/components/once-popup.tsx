import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, type IconName, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { tr } from '@/i18n';

const key = (id: string) => `learn.notice.${id}`;

/**
 * Thông báo cần người dùng đọc: popup giữa màn, chỉ đóng bằng "Đã hiểu" (hoặc nút Back), sau đó không
 * hiện lại trên máy này. Dùng thay cho dòng giải thích đặt sẵn trên màn. Bỏ `id` thì lần nào cũng hiện.
 */
export function OncePopup({
  id,
  icon = 'info',
  title,
  message,
}: {
  id?: string;
  icon?: IconName;
  title: string;
  message: string;
}) {
  const p = usePalette();
  const [open, setOpen] = useState(!id);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    AsyncStorage.getItem(key(id))
      .catch(() => null)
      .then((seen) => alive && setOpen(!seen));
    return () => {
      alive = false;
    };
  }, [id]);
  const close = () => {
    setOpen(false);
    if (id) AsyncStorage.setItem(key(id), '1').catch(() => undefined);
  };
  if (!open) return null;
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.backdrop, { backgroundColor: p.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: p.panel, borderColor: p.line }]}
        >
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body}>
            <View style={[styles.icon, { backgroundColor: p.muted }]}>
              <Icon name={icon} size={32} color={p.fg} weight="fill" />
            </View>
            <Txt variant="heading" accessibilityRole="header" style={styles.center}>
              {title}
            </Txt>
            <Txt tone="muted" style={styles.center}>
              {message}
            </Txt>
          </ScrollView>
          <Button label={tr('Đã hiểu')} fullWidth onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    gap: space.xl,
    padding: space.xl,
    borderRadius: radius.panel,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  body: { alignItems: 'center', gap: space.sm },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  center: { textAlign: 'center' },
});
