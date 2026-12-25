import { StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import { useBlockedUsers, useUnblockUser } from '@/features/moderation/moderation-api';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Người đã chặn, bỏ chặn từng người. */
export default function BlockedScreen() {
  const list = useBlockedUsers();
  const unblock = useUnblockUser();
  const blocked = list.data?.blocked;
  return (
    <Screen width="reading" onRefresh={() => list.refetch()}>
      {list.isLoading && <LoadingState rows={3} height={56} label={tr('Đang tải danh sách')} />}
      {!blocked && !list.isLoading && (
        <ErrorState
          title={tr('Không tải được danh sách')}
          description={errorText(list.error, tr('Vui lòng thử lại.'))}
          onRetry={() => void list.refetch()}
        />
      )}
      {unblock.error && (
        <InlineError>
          {errorText(unblock.error, tr('Không bỏ chặn được, vui lòng thử lại.'))}
        </InlineError>
      )}
      {blocked?.length === 0 && <EmptyState title={tr('Chưa chặn ai')} />}
      {blocked && blocked.length > 0 && (
        <Card>
          {blocked.map((u) => (
            <View key={u.userId} style={styles.row}>
              <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {u.displayName}
              </Txt>
              <Button
                label={tr('Bỏ chặn')}
                size="sm"
                variant="secondary"
                accessibilityLabel={tr('Bỏ chặn {0}', u.displayName)}
                disabled={unblock.isPending}
                onPress={() => unblock.mutate(u.userId)}
              />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
