import { router, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, IconButton, Sheet, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Bảng đổi khoá (G7 §5.2): mọi khoá, nút ⋯ mở quản lý khoá, "Thêm tài liệu" vào khoá đang học
 * (2 chạm từ màn Học) và tạo khoá mới từ tài liệu.
 */
export function CourseSwitcher({
  open,
  onClose,
  courses,
  activeId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  courses: readonly { id: string; title: string; updatedAt: string }[];
  activeId: string | null;
  onPick: (courseId: string) => void;
}) {
  const p = usePalette();
  const sorted = [...courses].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = courses.find((c) => c.id === activeId);
  const go = (href: Href) => {
    onClose();
    router.push(href);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Khoá của bạn">
      {sorted.map((c) => {
        const on = c.id === activeId;
        return (
          <View key={c.id} style={styles.line}>
            <Pressable
              onPress={() => {
                onPick(c.id);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={on ? `${c.title}, đang học` : c.title}
              style={[
                styles.row,
                {
                  borderColor: on ? p.primary : p.line,
                  backgroundColor: on ? p.brandSoft : p.panel,
                },
              ]}
            >
              <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
                {c.title}
              </Txt>
              {on && <Icon name="check" size={18} color={p.primary} />}
            </Pressable>
            <IconButton
              icon="settings"
              label={`Quản lý ${c.title}`}
              onPress={() => go(routes.course(c.id))}
              size={44}
            />
          </View>
        );
      })}
      {active && (
        <Button
          label={`Thêm tài liệu vào ${active.title}`}
          icon="upload"
          size="lg"
          fullWidth
          onPress={() => go(routes.addDocument(active.id))}
        />
      )}
      <Button
        label="Tạo khoá mới từ tài liệu"
        icon="plus"
        variant="secondary"
        fullWidth
        onPress={() => go(routes.newCourse)}
      />
      {Platform.OS !== 'web' && (
        <Button
          label="Nhận khoá chia sẻ"
          icon="users"
          variant="ghost"
          fullWidth
          onPress={() => go('/share/nearby' as Href)}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  row: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderWidth: 2,
    borderRadius: radius.control,
  },
});
