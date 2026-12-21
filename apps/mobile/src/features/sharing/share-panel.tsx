import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { Badge, Button, InlineError, SectionTitle, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import {
  useCourseMembers,
  useCreateShareLink,
  useRemoveMember,
  useRevokeShareLink,
  useShareLink,
} from './sharing-api';
import { NearbySendButton } from './nearby-share';
import { NfcWriteButton } from './nfc-share';

/** Chủ khoá học: link chia sẻ, người đang học. G7 bỏ bạn học nên không còn chia sẻ trực tiếp cho bạn. */
export function SharePanel({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const p = usePalette();
  const members = useCourseMembers(courseId, true);
  const link = useShareLink(courseId, true);
  const remove = useRemoveMember(courseId);
  const createLink = useCreateShareLink(courseId);
  const revokeLink = useRevokeShareLink(courseId);
  const url = link.data?.link?.url ?? null;
  const [more, setMore] = useState(false);
  const error = remove.error ?? createLink.error ?? revokeLink.error;
  const renewLink = async () => {
    const ok = await confirmAction({
      title: 'Tạo link mới?',
      message: 'Link cũ sẽ hết hiệu lực.',
      confirmLabel: 'Tạo link mới',
    });
    if (ok) createLink.mutate(undefined);
  };

  return (
    <View style={{ gap: space.md }}>
      <SectionTitle title="Chia sẻ" />

      <Txt variant="bodyStrong">Link chia sẻ</Txt>
      {url ? (
        <>
          <Button
            label="Gửi link"
            icon="share"
            fullWidth
            onPress={() =>
              void Share.share({ message: `Khoá học "${courseTitle}" trên LEARN:\n${url}` })
            }
          />
          <Button
            label="Cách khác"
            variant="ghost"
            iconRight={more ? 'chevron-up' : 'chevron-down'}
            onPress={() => setMore((v) => !v)}
          />
          {/* Ẩn bằng style, không gỡ: gỡ thì việc phát Bluetooth đang chạy sẽ dừng. */}
          <View style={more ? { gap: space.sm } : { display: 'none' }}>
            <NearbySendButton url={url} />
            <NfcWriteButton url={url} />
            {more && (
              <View style={styles.row}>
                <Button
                  label="Tạo link mới"
                  variant="secondary"
                  loading={createLink.isPending}
                  onPress={() => void renewLink()}
                />
                <Button
                  label="Tắt link"
                  variant="ghost"
                  loading={revokeLink.isPending}
                  onPress={() => revokeLink.mutate(undefined)}
                />
              </View>
            )}
          </View>
        </>
      ) : (
        <Button
          label="Bật link chia sẻ"
          icon="link"
          fullWidth
          loading={createLink.isPending || link.isLoading}
          onPress={() => createLink.mutate(undefined)}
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
