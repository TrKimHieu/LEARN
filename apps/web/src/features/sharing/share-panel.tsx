'use client';

import { useState } from 'react';
import type { Friend } from '@learn/contracts';
import { Badge, Button, Icon, InlineError, SectionTitle, UserText } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import {
  useAddMembers,
  useCourseMembers,
  useCreateShareLink,
  useRemoveMember,
  useRevokeShareLink,
  useShareLink,
} from './sharing-api';

/** Chủ khoá học: chia sẻ cho bạn bè, link chia sẻ, danh sách người đang học (chỉ học). */
/** `friends`: bạn học (trang truyền vào — feature này không đọc dữ liệu của feature friends). */
export function SharePanel({
  courseId,
  friends,
}: {
  courseId: string;
  friends: Friend[] | undefined;
}) {
  const members = useCourseMembers(courseId, true);
  const link = useShareLink(courseId, true);
  const add = useAddMembers(courseId);
  const remove = useRemoveMember(courseId);
  const createLink = useCreateShareLink(courseId);
  const revokeLink = useRevokeShareLink(courseId);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState(false);

  const memberIds = new Set(members.data?.members.map((m) => m.userId));
  const candidates = friends?.filter((f) => !memberIds.has(f.userId)) ?? [];
  const url = link.data?.link?.url ?? null;
  const error = add.error ?? remove.error ?? createLink.error ?? revokeLink.error;

  function toggle(userId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });
  }

  async function share() {
    await add.mutateAsync([...picked]);
    setPicked(new Set());
  }

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section aria-labelledby="share-title" className="min-w-0">
      <SectionTitle id="share-title">Chia sẻ</SectionTitle>
      <p className="mb-4 text-sm text-fg-subtle">
        Người được chia sẻ chỉ học: đọc bài, làm bài tập, ôn câu hỏi. Tiến độ của mỗi người là
        riêng.
      </p>

      <h3 className="mb-2 text-sm font-semibold">Chia sẻ cho bạn học</h3>
      {candidates.length === 0 ? (
        <p className="mb-6 text-sm text-fg-subtle">
          {friends?.length
            ? 'Mọi bạn học đều đã có khoá này.'
            : 'Bạn chưa có bạn học nào.'}
        </p>
      ) : (
        <div className="mb-6">
          <ul className="mb-3 flex flex-wrap gap-2">
            {candidates.map((f) => (
              <li key={f.userId}>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-line px-4 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft md:min-h-9">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={picked.has(f.userId)}
                    onChange={() => toggle(f.userId)}
                  />
                  <UserText>{f.displayName}</UserText>
                </label>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            disabled={picked.size === 0}
            loading={add.isPending}
            onClick={() => void share()}
          >
            <Icon name="share" size={16} />
            Chia sẻ{picked.size > 0 ? ` cho ${picked.size} người` : ''}
          </Button>
        </div>
      )}

      <h3 className="mb-2 text-sm font-semibold">Link chia sẻ</h3>
      <p className="mb-3 text-sm text-fg-subtle">
        Ai có link và đăng nhập sẽ được thêm vào khoá học. Tạo link mới thì link cũ hết hiệu lực;
        người đã vào vẫn giữ quyền.
      </p>
      {url ? (
        <div className="mb-6">
          <p className="mb-2 break-all rounded-control bg-muted px-3.5 py-2.5 font-mono text-xs">
            {url}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void copy()}>
              <Icon name="copy" size={16} />
              {copied ? 'Đã sao chép' : 'Sao chép'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={createLink.isPending}
              onClick={() => createLink.mutate(undefined)}
            >
              Tạo link mới
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={revokeLink.isPending}
              onClick={() => revokeLink.mutate(undefined)}
            >
              Tắt link
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          className="mb-6"
          loading={createLink.isPending || link.isLoading}
          onClick={() => createLink.mutate(undefined)}
        >
          <Icon name="link" size={16} />
          Bật link chia sẻ
        </Button>
      )}

      <h3 className="mb-2 text-sm font-semibold">
        Người đang học{members.data ? ` (${members.data.members.length})` : ''}
      </h3>
      {members.data?.members.length === 0 && (
        <p className="text-sm text-fg-subtle">Chưa chia sẻ cho ai.</p>
      )}
      <ul className="divide-y divide-line">
        {members.data?.members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                <UserText>{m.displayName}</UserText>
              </p>
              <p className="text-xs text-fg-subtle">Tham gia {relativeTime(m.addedAt)}</p>
            </div>
            <Badge tone={m.source === 'FRIEND' ? 'info' : 'neutral'}>
              {m.source === 'FRIEND' ? 'Bạn học' : 'Qua link'}
            </Badge>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Gỡ ${m.displayName} khỏi khoá học`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(m.userId)}
            >
              Gỡ
            </Button>
          </li>
        ))}
      </ul>

      {Boolean(error) && (
        <InlineError className="mt-3">
          {errorText(error, 'Không thực hiện được, vui lòng thử lại.')}
        </InlineError>
      )}
    </section>
  );
}
