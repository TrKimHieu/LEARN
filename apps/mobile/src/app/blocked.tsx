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

/** Người đã chặn, bỏ chặn từng người. */
export default function BlockedScreen() {
  const list = useBlockedUsers();
  const unblock = useUnblockUser();
  const blocked = list.data?.blocked;
  return (
    <Screen width="reading" onRefresh={() => list.refetch()}>
      {list.isLoading && <LoadingState rows={3} height={56} label="Đang tải danh sách" />}
      {!blocked && !list.isLoading && (
        <ErrorState
          title="Không tải được danh sách"
          description={errorText(list.error, 'Vui lòng thử lại.')}
          onRetry={() => void list.refetch()}
        />
      )}
      {unblock.error && (
        <InlineError>
          {errorText(unblock.error, 'Không bỏ chặn được, vui lòng thử lại.')}
        </InlineError>
      )}
      {blocked?.length === 0 && <EmptyState title="Chưa chặn ai" />}
      {blocked && blocked.length > 0 && (
        <Card>
          {blocked.map((u) => (
            <View key={u.userId} style={styles.row}>
              <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {u.displayName}
              </Txt>
              <Button
                label="Bỏ chặn"
                size="sm"
                variant="secondary"
                accessibilityLabel={`Bỏ chặn ${u.displayName}`}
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
