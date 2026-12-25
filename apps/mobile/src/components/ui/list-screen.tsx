import { Fragment, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { Field } from './field';
import { Grid } from './grid';

/** Như `Screen` nhưng chỉ dựng các dòng đang thấy: dùng cho danh sách có thể dài. */
export function ListScreen<T>({
  data,
  keyOf,
  renderItem,
  header,
  footer,
  onRefresh,
  topInset = false,
  width = 'wide',
  grid = false,
}: {
  data: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => React.ReactElement;
  header?: React.ReactElement;
  footer?: React.ReactElement | null;
  onRefresh?: () => Promise<unknown>;
  topInset?: boolean;
  width?: keyof typeof contentWidth;
  /** Màn rộng thì xếp các mục thành nhiều cột. */
  grid?: boolean;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const [refreshing, setRefreshing] = useState(false);
  const columns = grid ? layout.columns : 1;
  const rows = Array.from({ length: Math.ceil(data.length / columns) }, (_, r) =>
    data.slice(r * columns, (r + 1) * columns),
  );
  const row = [styles.row, { maxWidth: contentWidth[width] }];
  return (
    <View style={{ flex: 1, backgroundColor: p.app, paddingTop: topInset ? insets.top : 0 }}>
      <FlatList
        data={rows}
        keyExtractor={(items) => keyOf(items[0]!)}
        renderItem={({ item: items, index: r }) => (
          <View style={row}>
            {columns === 1 ? (
              renderItem(items[0]!, r)
            ) : (
              <Grid columns={columns}>
                {items.map((item, c) => (
                  <Fragment key={keyOf(item)}>{renderItem(item, r * columns + c)}</Fragment>
                ))}
              </Grid>
            )}
          </View>
        )}
        ListHeaderComponent={
          header ? <View style={[row, styles.header]}>{header}</View> : undefined
        }
        // Rỗng: phần đầu giãn hết khung, trạng thái trống đứng giữa màn.
        ListHeaderComponentStyle={data.length === 0 ? styles.fill : undefined}
        alwaysBounceVertical={Boolean(onRefresh)}
        ListFooterComponent={footer ? <View style={row}>{footer}</View> : undefined}
        initialNumToRender={20}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          gap: space.md,
          paddingTop: space.lg,
          paddingBottom: space.xxl,
          paddingLeft: insets.left + layout.gutter,
          paddingRight: insets.right + layout.gutter,
        }}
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
      />
    </View>
  );
}

/** Ít mục thì nhìn là thấy, không cần ô tìm. */
const SEARCH_FROM = 6;

/** Ô tìm trong danh sách; tự ẩn khi danh sách ngắn. */
export function SearchField({
  label,
  count,
  value,
  onChange,
}: {
  label: string;
  /** Số mục khi chưa lọc. */
  count: number;
  value: string;
  onChange: (v: string) => void;
}) {
  if (count < SEARCH_FROM) return null;
  return (
    <Field
      label={label}
      value={value}
      onChangeText={onChange}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
    />
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', alignSelf: 'center' },
  header: { flexGrow: 1, gap: space.xl },
  fill: { flexGrow: 1 },
});
