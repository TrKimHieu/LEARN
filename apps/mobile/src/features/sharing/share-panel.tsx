import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import type { Friend } from '@/contracts';
import { Badge, Button, Icon, InlineError, SectionTitle, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import {
  useAddMembers,
  useCourseMembers,
  useCreateShareLink,
  useRemoveMember,
  useRevokeShareLink,
  useShareLink,
} from './sharing-api';

/** Chủ khoá học: chia sẻ cho bạn học, link chia sẻ, người đang học (giống web `SharePanel`). */
export function SharePanel({
  courseId,
  courseTitle,
  friends,
}: {
  courseId: string;
  courseTitle: string;
  /** Màn truyền vào — feature này không đọc dữ liệu của feature friends. */
  friends: Friend[] | undefined;
}) {
  const p = usePalette();
  const members = useCourseMembers(courseId, true);
  const link = useShareLink(courseId, true);
  const add = useAddMembers(courseId);
  const remove = useRemoveMember(courseId);
  const createLink = useCreateShareLink(courseId);
  const revokeLink = useRevokeShareLink(courseId);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const memberIds = new Set(members.data?.members.map((m) => m.userId));
  const candidates = friends?.filter((f) => !memberIds.has(f.userId)) ?? [];
  const url = link.data?.link?.url ?? null;
  const error = add.error ?? remove.error ?? createLink.error ?? revokeLink.error;

  const toggle = (userId: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });

  return (
    <View style={{ gap: space.md }}>
      <SectionTitle
        title="Chia sẻ"
        description="Người được chia sẻ chỉ học: đọc bài, làm bài tập. Tiến độ mỗi người là riêng."
      />

      <Txt variant="bodyStrong">Chia sẻ cho bạn học</Txt>
      {candidates.length === 0 ? (
        <Txt variant="small" tone="subtle">
          {friends?.length ? 'Mọi bạn học đều đã có khoá này.' : 'Bạn chưa có bạn học nào.'}
        </Txt>
      ) : (
        <>
          <View style={styles.chips}>
            {candidates.map((f) => {
              const on = picked.has(f.userId);
              return (
                <Pressable
                  key={f.userId}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => toggle(f.userId)}
                  style={[
                    styles.chip,
                    {
                      borderColor: on ? p.primary : p.line,
                      backgroundColor: on ? p.brandSoft : 'transparent',
                    },
                  ]}
                >
                  {on && <Icon name="check" size={16} />}
                  <Txt variant="small">{f.displayName}</Txt>
                </Pressable>
              );
            })}
          </View>
          <Button
            label={picked.size > 0 ? `Chia sẻ cho ${picked.size} người` : 'Chia sẻ'}
            icon="share"
            disabled={picked.size === 0}
            loading={add.isPending}
            onPress={() => add.mutate([...picked], { onSuccess: () => setPicked(new Set()) })}
            style={{ alignSelf: 'flex-start' }}
          />
        </>
      )}

      <Txt variant="bodyStrong">Link chia sẻ</Txt>
      <Txt variant="small" tone="subtle">
        Ai có link và đăng nhập sẽ được thêm vào khoá. Tạo link mới thì link cũ hết hiệu lực; người
        đã vào vẫn giữ quyền.
      </Txt>
      {url ? (
        <View style={styles.row}>
          <Button
            label="Gửi link"
            icon="share"
            onPress={() =>
              void Share.share({ message: `Khoá học "${courseTitle}" trên LEARN:\n${url}` })
            }
          />
          <Button
            label="Tạo link mới"
            variant="secondary"
            loading={createLink.isPending}
            onPress={() => createLink.mutate(undefined)}
          />
          <Button
            label="Tắt link"
            variant="ghost"
            loading={revokeLink.isPending}
            onPress={() => revokeLink.mutate(undefined)}
          />
        </View>
      ) : (
        <Button
          label="Bật link chia sẻ"
          icon="link"
          variant="secondary"
          loading={createLink.isPending || link.isLoading}
          onPress={() => createLink.mutate(undefined)}
          style={{ alignSelf: 'flex-start' }}
        />
      )}

      <Txt variant="bodyStrong">{`Người đang học${members.data ? ` (${members.data.members.length})` : ''}`}</Txt>
      {members.data?.members.length === 0 && (
        <Txt variant="small" tone="subtle">
          Chưa chia sẻ cho ai.
        </Txt>
      )}
      {members.data?.members.map((m) => (
        <View key={m.userId} style={[styles.member, { borderColor: p.line }]}>
          <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
            {m.displayName}
          </Txt>
          <Badge
            label={m.source === 'FRIEND' ? 'Bạn học' : 'Qua link'}
            tone={m.source === 'FRIEND' ? 'info' : 'neutral'}
          />
          <Button
            label="Gỡ"
            size="sm"
            variant="ghost"
            accessibilityLabel={`Gỡ ${m.displayName} khỏi khoá học`}
            disabled={remove.isPending}
            onPress={() => remove.mutate(m.userId)}
          />
        </View>
      ))}

      {Boolean(error) && (
        <InlineError>{errorText(error, 'Không thực hiện được, vui lòng thử lại.')}</InlineError>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: 999,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
