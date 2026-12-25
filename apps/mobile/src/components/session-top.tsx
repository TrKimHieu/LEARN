import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { warmSounds } from '@/lib/feedback';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { IconButton, ProgressBar, Txt } from './ui';
import { PopIn } from './ui/pop-in';
import { tr } from '@/i18n';

/**
 * Đầu một phiên học, thay cho header của màn: nút thoát, thanh tiến độ, combo. Đứng yên khi cuộn.
 * Thoát đi qua `router.back()` nên hộp hỏi "Dừng làm bài?" vẫn chặn được.
 */
export function SessionTop({
  progress,
  combo = 0,
  position,
  children,
}: {
  /** `label` đọc cho trình đọc màn hình, ví dụ "Đã làm 2 trên 5 câu". Bỏ trống ở màn kết quả. */
  progress?: { done: number; total: number; label: string };
  /** Chuỗi đúng liên tiếp; từ 2 trở lên thì hiện trên thanh. */
  combo?: number;
  /** Đang ở mục thứ mấy, ví dụ "2/5". Bỏ trống khi tổng số còn đổi (câu sai quay lại). */
  position?: string;
  /** Nút phụ bên phải. */
  children?: React.ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  useEffect(warmSounds, []);
  // Một màu cho cả chữ combo và thanh; chưa có combo thì thanh giữ xanh thường.
  const comboColor = combo >= 2 ? p.flame : undefined;
  return (
    <View
      style={{
        backgroundColor: p.app,
        paddingTop: insets.top + space.md,
        paddingLeft: insets.left + layout.gutter - space.sm,
        paddingRight: insets.right + layout.gutter,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.row}>
        <IconButton icon="x" label={tr('Thoát')} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          {comboColor && (
            <PopIn key={combo} style={styles.combo}>
              <Txt
                variant="caption"
                maxFontSizeMultiplier={1.2}
                accessibilityLabel={tr('{0} câu đúng liên tiếp', combo)}
                style={{ color: comboColor, letterSpacing: 0.5 }}
              >
                {`COMBO x${combo}`}
              </Txt>
            </PopIn>
          )}
          {progress && (
            <ProgressBar
              value={progress.done}
              max={progress.total}
              height={14}
              fill={comboColor}
              label={progress.label}
            />
          )}
        </View>
        {position && (
          <Txt variant="smallStrong" tone="subtle">
            {position}
          </Txt>
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    width: '100%',
    maxWidth: contentWidth.reading,
    alignSelf: 'center',
  },
  combo: { position: 'absolute', bottom: 16, left: space.sm },
});
