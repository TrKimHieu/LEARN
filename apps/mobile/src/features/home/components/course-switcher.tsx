import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Sheet, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Bảng đổi khoá: chỉ đổi khoá đang học và "Thêm tài liệu" vào khoá đó (2 chạm từ màn Học).
 * Quản lý, tạo và nhận khoá ở tab Khoá.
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
