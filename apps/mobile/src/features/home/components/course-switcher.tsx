import { router, type Href } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import { Button, Icon, Sheet, Txt } from '@/components/ui';
import { courseCode } from '@/contracts';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import type { BarCourse } from './learn-top-bar';
import { tr } from '@/i18n';

/**
 * Bảng đổi khoá: chỉ đổi khoá đang học và "Thêm tài liệu" vào khoá đó (2 chạm từ màn Học).
 * Quản lý, tạo và nhận khoá ở tab Khoá.
 */
export const CourseSwitcher = memo(function CourseSwitcher({
  open,
  onClose,
  courses,
  activeId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  courses: readonly (BarCourse & { updatedAt: string })[];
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
    <Sheet open={open} onClose={onClose} title={tr('Khoá của bạn')}>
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
              accessibilityLabel={on ? tr('{0}, đang học', c.title) : c.title}
              style={[
                styles.row,
                {
                  borderColor: on ? p.primary : p.line,
                  backgroundColor: on ? p.brandSoft : p.panel,
                },
              ]}
            >
              <CourseCover
                id={c.id}
                title={c.title}
                image={c.coverImage}
                style={{ width: 40, height: 40, borderRadius: radius.control - 4 }}
                initialSize={18}
              />
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong" numberOfLines={2}>
                  {c.title}
                </Txt>
                <Txt variant="caption" tone="subtle">
                  {c.code ?? courseCode(c.title)}
                </Txt>
              </View>
              {on && <Icon name="check" size={18} color={p.primary} />}
            </Pressable>
          </View>
        );
      })}
      {active && (
        <Button
          label={tr('Thêm tài liệu')}
          icon="upload"
          size="lg"
          fullWidth
          onPress={() => go(routes.addDocument(active.id))}
        />
      )}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  row: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderWidth: 2,
    borderRadius: radius.control,
  },
});
