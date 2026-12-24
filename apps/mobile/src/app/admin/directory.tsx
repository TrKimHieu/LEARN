import { useState } from 'react';
import { View } from 'react-native';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  InlineError,
  LoadingState,
  Screen,
  Segmented,
  Txt,
} from '@/components/ui';
import {
  useAdminCourses,
  useAdminCreditOrders,
  useAdminUsers,
  useSettleCreditOrder,
} from '@/features/admin/admin-api';
import { creditText, ORDER_STATUS, vnd } from '@/features/credits/credit-text';
import type { AdminCreditOrder } from '@/contracts';
import { confirmAction } from '@/lib/dialog';
import { errorDetail, errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { space } from '@/theme/tokens';

type Tab = 'users' | 'courses' | 'orders';
const TABS = [
  { value: 'users', label: 'Người dùng' },
  { value: 'courses', label: 'Khoá học' },
  { value: 'orders', label: 'Nạp credit' },
] as const;

const COURSE_STATUS: Record<string, string> = {
  DRAFT: 'Nháp',
  READY: 'Sẵn sàng',
  ARCHIVED: 'Đã lưu trữ',
};
/** W6: người dùng, khoá học, đơn nạp credit (xác nhận tay khi khách ghi sai nội dung). Quyền ADMIN do server kiểm. */
export default function AdminDirectoryScreen() {
  const [tab, setTab] = useState<Tab>('users');
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const users = useAdminUsers(tab === 'users' ? q : undefined);
  const courses = useAdminCourses(tab === 'courses' ? q : undefined);
  const orders = useAdminCreditOrders();
  const settle = useSettleCreditOrder();

  async function confirmPaid(o: AdminCreditOrder) {
    const ok = await confirmAction({
      title: `Đã nhận ${vnd(o.amountVnd)}?`,
      message: `${o.email} sẽ được cộng ${creditText(o.credits)}. Không thể hoàn tác.`,
      confirmLabel: 'Cộng credit',
      destructive: false,
    });
    if (ok) settle.mutate(o.id);
  }

  const active = tab === 'users' ? users : tab === 'courses' ? courses : orders;

  const rows: { id: string; title: string; sub: string; badge?: string; settle?: () => void }[] =
    tab === 'users'
      ? (users.data?.users ?? []).map((u) => ({
          id: u.id,
          title: u.displayName || u.email,
          sub: `${u.email} · ${u.courseCount} khoá · ${creditText(u.creditBalance)} · tạo ${relativeTime(u.createdAt)}`,
          badge: u.role === 'ADMIN' ? 'Quản trị viên' : undefined,
        }))
      : tab === 'courses'
        ? (courses.data?.courses ?? []).map((c) => ({
            id: c.id,
            title: c.title,
            sub: `${c.ownerEmail} · ${c.lessonCount} bài · ${c.documentCount} tài liệu · cập nhật ${relativeTime(c.updatedAt)}`,
            badge: COURSE_STATUS[c.status],
          }))
        : (orders.data?.orders ?? []).map((o) => ({
            id: o.id,
            title: o.email,
            sub: `${o.code} · ${creditText(o.credits)} · ${vnd(o.amountVnd)} · ${relativeTime(o.createdAt)}`,
            badge: ORDER_STATUS[o.status],
            settle: o.status === 'PAID' ? undefined : () => void confirmPaid(o),
          }));

  return (
    <Screen onRefresh={() => active.refetch()}>
      <Segmented
        label="Danh mục"
        value={tab}
        options={TABS}
        onChange={(v) => {
          setTab(v);
          setDraft('');
          setQ('');
        }}
      />
      {tab !== 'orders' && (
        <Field
          label={tab === 'users' ? 'Tìm theo email' : 'Tìm theo tên khoá học'}
          value={draft}
          onChangeText={(v) => {
            setDraft(v);
            if (!v.trim()) setQ('');
          }}
          returnKeyType="search"
          autoCapitalize="none"
          onSubmitEditing={() => setQ(draft.trim())}
        />
      )}
      {active.isLoading && <LoadingState rows={4} height={64} label="Đang tải" />}
      {!active.data && !active.isLoading && (
        <ErrorState
          title="Không tải được danh sách"
          description={errorText(active.error, 'Vui lòng thử lại.')}
          detail={errorDetail(active.error)}
          onRetry={() => void active.refetch()}
        />
      )}
      {active.data && rows.length === 0 && (
        <EmptyState
          compact
          title={
            q
              ? `Không có kết quả khớp "${q}"`
              : tab === 'orders'
                ? 'Chưa có đơn nạp nào'
                : 'Chưa có dữ liệu'
          }
        />
      )}
      {rows.length > 0 && (
        <Card padded={false}>
          {rows.map((r, i) => (
            <View key={r.id}>
              {i > 0 && <Divider />}
              <View style={{ padding: space.md, gap: space.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Txt variant="smallStrong" numberOfLines={2} style={{ flex: 1 }}>
                    {r.title}
                  </Txt>
                  {r.badge && <Badge label={r.badge} tone="outline" />}
                </View>
                <Txt variant="caption" tone="subtle">
                  {r.sub}
                </Txt>
                {r.settle && (
                  <Button
                    label="Đã nhận tiền"
                    size="sm"
                    variant="secondary"
                    loading={settle.isPending && settle.variables === r.id}
                    disabled={settle.isPending}
                    onPress={r.settle}
                    style={{ alignSelf: 'flex-start' }}
                  />
                )}
                {settle.isError && settle.variables === r.id && (
                  <InlineError>
                    {errorText(settle.error, 'Không xác nhận được, vui lòng thử lại.')}
                  </InlineError>
                )}
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
