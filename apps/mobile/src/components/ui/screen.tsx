import { forwardRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme/theme';
import { contentWidth, useLayout } from '@/theme/layout';
import { space } from '@/theme/tokens';
import { Txt } from './text';

/**
 * Khung của một màn: nội dung vừa thì đứng yên, dài hơn khung mới cuộn. Lề 16, kéo xuống để tải lại.
 * Hành động chính đặt trong `ActionBar` ngay sau `Screen` để luôn nằm dưới đáy.
 * `topInset`: màn trong Tabs không có header native nên tự chừa tai thỏ và che nội dung cuộn qua đó.
 */
export const Screen = forwardRef<
  ScrollViewInstance,
  ScrollViewProps & {
    children: React.ReactNode;
    onRefresh?: () => Promise<unknown>;
    topInset?: boolean;
    bottomSpace?: number;
    width?: keyof typeof contentWidth;
  }
>(function Screen(
  {
    children,
    onRefresh,
    topInset = false,
    bottomSpace = space.xxl,
    width = 'wide',
    contentContainerStyle,
    ...rest
  },
  ref,
) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const [refreshing, setRefreshing] = useState(false);

  const scroll = (
    <ScrollView
      ref={ref}
      {...rest}
      style={{ flex: 1, backgroundColor: p.app }}
      // iOS mặc định nảy cả khi nội dung vừa khung: màn ngắn phải đứng yên.
      alwaysBounceVertical={Boolean(onRefresh)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: (topInset ? insets.top : 0) + space.lg,
          paddingBottom: bottomSpace,
          paddingLeft: insets.left + layout.gutter,
          paddingRight: insets.right + layout.gutter,
        },
        contentContainerStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            tintColor={p.fgSubtle}
            colors={[p.fgMuted]}
            progressBackgroundColor={p.panel}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await onRefresh();
              } finally {
                setRefreshing(false);
              }
            }}
          />
        ) : undefined
      }
    >
      <View testID="screen-body" style={[styles.body, { maxWidth: contentWidth[width] }]}>
        {children}
      </View>
    </ScrollView>
  );
  if (!topInset) return scroll;
  return (
    <View style={{ flex: 1 }}>
      {scroll}
      <View
        testID="status-bar-cover"
        pointerEvents="none"
        style={[styles.cover, { height: insets.top, backgroundColor: p.app }]}
      />
    </View>
  );
});

/** Đầu màn cấp cao (tab): tiêu đề lớn + một câu có thông tin + hành động. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Txt variant="display" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Txt>
        {action}
      </View>
      {description ? (
        typeof description === 'string' ? (
          <Txt variant="small" tone="subtle">
            {description}
          </Txt>
        ) : (
          description
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Màn ngắn vẫn cao bằng khung: trạng thái trống/lỗi và nội dung `flexGrow` đứng đúng chỗ.
  content: { flexGrow: 1 },
  cover: { position: 'absolute', top: 0, left: 0, right: 0 },
  body: { flexGrow: 1, width: '100%', alignSelf: 'center', gap: space.xl },
  header: { gap: space.xs },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
