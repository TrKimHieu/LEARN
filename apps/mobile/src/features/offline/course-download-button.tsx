import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, InlineError, ProgressRing } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { confirmRemoveDownload } from './confirm-remove-download';
import { useCourseDownload, useRemoveDownload } from './downloads-api';
import { tr } from '@/i18n';

/**
 * Nút tròn tải khoá về máy, đứng cạnh nút chính (`children`). Trạng thái nằm ngay trên icon: viền là
 * chưa tải, vòng chạy là đang tải, tô đặc là đã tải (bấm để xoá bản tải).
 */
export function CourseDownloadButton({
  courseId,
  children,
}: {
  courseId: string;
  children?: React.ReactNode;
}) {
  const p = usePalette();
  const { available, downloaded, ratio, error, start } = useCourseDownload(courseId);
  const remove = useRemoveDownload();
  const onPress = async () => {
    if (!downloaded) return start();
    if (await confirmRemoveDownload()) remove.mutate(courseId);
  };
  if (!available) return children;
  const percent = ratio === null ? null : Math.round(ratio * 100);
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>{children}</View>
        {percent !== null ? (
          <View style={styles.button}>
            <ProgressRing
              value={percent}
              max={100}
              size={30}
              stroke={3}
              label={tr('Đang tải {0}%', percent)}
            />
          </View>
        ) : (
          <Pressable
            onPress={() => void onPress()}
            accessibilityRole="button"
            accessibilityLabel={downloaded ? tr('Đã tải về máy. Xoá bản tải') : tr('Tải về máy')}
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}
          >
            <Icon
              name="download-circle"
              size={36}
              color={downloaded ? p.primary : p.fg}
              weight={downloaded ? 'fill' : 'regular'}
            />
          </Pressable>
        )}
      </View>
      {remove.error && downloaded && (
        <InlineError>{tr('Không xoá được bản tải, vui lòng thử lại.')}</InlineError>
      )}
      {error && percent === null && (
        <InlineError>
          {tr('Không tải được khoá học. {0}', errorText(error, tr('Vui lòng thử lại.')))}
        </InlineError>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
