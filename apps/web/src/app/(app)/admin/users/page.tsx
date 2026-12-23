'use client';

import { formatDate } from '@/lib/format';
import { dots } from '@/features/credits/credit-text';
import { useAdminUsers } from '@/features/admin/admin-api';
import type { AdminUser } from '@learn/contracts';
import { useState, type FormEvent } from 'react';
import { useAdjustCredits } from '@/features/admin/admin-api';
import {
  Badge,
  Button,
  InlineError,
  Input,
  PageHeader,
  Table,
  TableCard,
  Tbody,
  Td,
  Th,
  TableEmpty,
  TableSkeleton,
  Thead,
} from '@/components/ui';
import { ErrorState } from '@/components/ui/states';
import { Reveal } from '@/lib/motion';
import { errorDetail, errorText } from '@/lib/api-client';
import { useDebouncedQueryParam } from '@/lib/url-state';
import { humanizeCode } from '@/lib/humanize';
import { usePageTitle } from '@/lib/use-page-title';

export default function AdminUsersPage() {
  usePageTitle('Quản trị · Người dùng');
  const [q, setQ, committedQ] = useDebouncedQueryParam('q');
  const users = useAdminUsers(committedQ || undefined);

  return (
    <section>
      <PageHeader
        title="Người dùng"
        action={
          <>
            <label htmlFor="user-search" className="sr-only">
              Tìm người dùng theo email
            </label>
            <Input
              id="user-search"
              type="search"
              icon="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo email…"
              className="w-full sm:w-72"
            />
          </>
        }
      />

      {users.isLoading && <TableSkeleton columns={6} />}

      {users.isError && (
        <ErrorState
          title="Không tải được danh sách người dùng"
          description={errorText(users.error, 'Vui lòng thử lại.')}
          detail={errorDetail(users.error)}
          onRetry={() => void users.refetch()}
        />
      )}

      {users.data &&
        users.data.users.length === 0 &&
        (committedQ ? (
          <TableEmpty
            title={`Không có người dùng nào khớp "${committedQ}"`}
            description="Thử một phần của địa chỉ email, hoặc bỏ bộ lọc để xem toàn bộ."
            onClearFilter={() => setQ('')}
          />
        ) : (
          <TableEmpty
            icon="shield"
            title="Chưa có người dùng nào"
            description="Tài khoản sẽ xuất hiện ở đây ngay khi có người đăng ký."
          />
        ))}

      {users.data && users.data.users.length > 0 && (
        <Reveal>
          <TableCard>
            <Table>
              <Thead>
                <Th>Email</Th>
                <Th>Tên</Th>
                <Th>Vai trò</Th>
                <Th>Credit</Th>
                <Th align="right">Số khóa học</Th>
                <Th>Ngày tạo</Th>
              </Thead>
              <Tbody>
                {users.data.users.map((u) => (
                  <tr key={u.id}>
                    <Td className="font-medium text-fg">{u.email}</Td>
                    <Td>{u.displayName}</Td>
                    <Td>
                      <Badge
                        tone={u.role === 'ADMIN' ? 'info' : 'neutral'}
                        icon={u.role === 'ADMIN' ? 'shield' : undefined}
                      >
                        {u.role === 'ADMIN'
                          ? 'Quản trị viên'
                          : u.role === 'LEARNER'
                            ? 'Người học'
                            : humanizeCode(u.role)}
                      </Badge>
                    </Td>
                    <Td>
                      <CreditCell user={u} />
                    </Td>
                    <Td align="right" className="tabular-nums">
                      {u.courseCount}
                    </Td>
                    <Td className="whitespace-nowrap text-fg-subtle">{formatDate(u.createdAt)}</Td>
                  </tr>
                ))}
              </Tbody>
            </Table>
          </TableCard>
        </Reveal>
      )}
    </section>
  );
}

/** Số dư kèm nút cộng/trừ tay. `requestId` giữ nguyên khi gửi lại nên không cộng hai lần. */
function CreditCell({ user }: { user: AdminUser }) {
  const adjust = useAdjustCredits();
  const [requestId, setRequestId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!requestId) return;
    try {
      await adjust.mutateAsync({ userId: user.id, amount: Number(amount), note, requestId });
      setRequestId(null);
      setAmount('');
      setNote('');
    } catch {
      // Lỗi hiện ngay dưới form qua `adjust.error`.
    }
  }

  if (!requestId)
    return (
      <div className="flex items-center gap-3">
        <span className="font-medium tabular-nums">{dots(user.creditBalance)}</span>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Điều chỉnh credit của ${user.email}`}
          onClick={() => setRequestId(crypto.randomUUID())}
        >
          Điều chỉnh
        </Button>
      </div>
    );
  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex min-w-72 flex-col gap-2">
      <div className="flex gap-2">
        <Input
          type="number"
          required
          aria-label="Số credit, số âm để trừ"
          placeholder="+10000 / -10000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-28"
        />
        <Input
          required
          minLength={3}
          maxLength={200}
          aria-label="Lý do"
          placeholder="Lý do"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      {adjust.isError && (
        <InlineError>{errorText(adjust.error, 'Không điều chỉnh được.')}</InlineError>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={adjust.isPending}>
          Lưu
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setRequestId(null)}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
