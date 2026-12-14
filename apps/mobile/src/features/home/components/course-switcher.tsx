import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Sheet, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const RECENT = 5;

/** Chuyển nhanh khoá đang học (spec G6 / §5 5.1): các khoá gần đây, tất cả khoá, tạo khoá. */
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
  const recent = [...courses]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, RECENT);
  const go = (href: Href) => {
    onClose();
    router.navigate(href);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Khóa đang học">
      {recent.map((c) => {
        const active = c.id === activeId;
        return (
          <Pressable
            key={c.id}
            onPress={() => {
              onPick(c.id);
              onClose();
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={active ? `${c.title}, đang học` : c.title}
            style={[
              styles.row,
              {
                borderColor: active ? p.primary : p.line,
                backgroundColor: active ? p.brandSoft : p.panel,
              },
            ]}
          >
            <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
              {c.title}
            </Txt>
            {active && <Icon name="check" size={18} color={p.primary} />}
          </Pressable>
        );
      })}
      <Button
        label="Tất cả khóa học"
        icon="layers"
        variant="secondary"
        fullWidth
        onPress={() => go('/(tabs)/courses' as Href)}
      />
      <Button
        label="Tạo khóa học"
        icon="plus"
        variant="ghost"
        fullWidth
        onPress={() => go(routes.newCourse)}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderWidth: 2,
    borderRadius: radius.control,
  },
});
