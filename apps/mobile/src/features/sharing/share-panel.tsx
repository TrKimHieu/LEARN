import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { Badge, Button, IconTile, InlineError, TileRow, Txt } from '@/components/ui';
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
import { useNearbySend } from './nearby-share';
import { useNfcWrite } from './nfc-share';

/** Chủ khoá học: link chia sẻ, người đang học. G7 bỏ bạn học nên không còn chia sẻ trực tiếp cho bạn. */
export function SharePanel({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const p = usePalette();
  const members = useCourseMembers(courseId, true);
  const link = useShareLink(courseId, true);
  const remove = useRemoveMember(courseId);
  const createLink = useCreateShareLink(courseId);
  const revokeLink = useRevokeShareLink(courseId);
  const url = link.data?.link?.url ?? null;
  const [sendError, setSendError] = useState<unknown>(null);
  /** Link chỉ được tạo khi chủ khoá chọn một cách chia sẻ, không tạo sẵn lúc mở màn. */
  const ensureUrl = async () => {
    // Chưa biết đã có link chưa thì hỏi trước: tạo mới sẽ làm link cũ hết hiệu lực.
    const known = link.data ?? (await link.refetch({ throwOnError: true })).data;
    const made = known?.link ?? (await createLink.mutateAsync(undefined)).link;
    if (!made) throw new Error('Chưa tạo được link chia sẻ, vui lòng thử lại.');
    return made.url;
  };
  const nearby = useNearbySend(url, ensureUrl);
  const nfc = useNfcWrite(url, ensureUrl);
  const send = async () => {
    setSendError(null);
    try {
      const to = await ensureUrl();
      await Share.share({ message: `Khoá học "${courseTitle}" trên LEARN:\n${to}` });
    } catch (e) {
      setSendError(e);
    }
  };
  const error = sendError ?? remove.error ?? revokeLink.error;
  const renewLink = async () => {
    const ok = await confirmAction({
      title: 'Tạo link mới?',
      message: 'Link cũ sẽ hết hiệu lực.',
      confirmLabel: 'Tạo link mới',
    });
    if (!ok) return;
    setSendError(null);
    createLink.mutate(undefined, { onError: setSendError });
  };

  return (
    <View style={{ gap: space.md }}>
      <TileRow>
        <IconTile
          icon="share"
          text="Gửi link"
          busy={createLink.isPending}
          onPress={() => void send()}
        />
        {nearby.available && (
          <IconTile
            icon={nearby.state === 'on' ? 'stop' : 'bluetooth'}
            text={nearby.state === 'on' ? 'Dừng' : 'Ở gần'}
            label={nearby.state === 'on' ? 'Dừng chia sẻ ở gần' : 'Chia sẻ ở gần'}
            active={nearby.state === 'on'}
            busy={nearby.state === 'starting'}
            onPress={nearby.toggle}
          />
        )}
        {nfc.available && (
          <IconTile
            icon={nfc.state === 'waiting' ? 'stop' : 'nfc'}
            text={nfc.state === 'waiting' ? 'Huỷ' : 'Thẻ NFC'}
            label={nfc.state === 'waiting' ? 'Huỷ ghi thẻ' : 'Ghi vào thẻ NFC'}
            active={nfc.state === 'waiting'}
            onPress={nfc.toggle}
          />
        )}
      </TileRow>
      {nfc.state !== 'idle' && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          {nfc.state === 'waiting'
            ? 'Chạm thẻ NFC vào mặt sau máy và giữ yên.'
            : 'Đã ghi. Ai chạm thẻ này bằng máy Android có LEARN sẽ mở khoá học.'}
        </Txt>
      )}
      {[nearby.error, nfc.error].map((e, i) => e && <InlineError key={i}>{e}</InlineError>)}
      {url && (
        <View style={styles.row}>
          <Button
            label="Tạo link mới"
            size="sm"
            variant="ghost"
            disabled={createLink.isPending}
            onPress={() => void renewLink()}
          />
          <Button
            label="Tắt link"
            size="sm"
            variant="ghost"
            loading={revokeLink.isPending}
            onPress={() => {
              nearby.stop();
              revokeLink.mutate(undefined);
            }}
          />
        </View>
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
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
