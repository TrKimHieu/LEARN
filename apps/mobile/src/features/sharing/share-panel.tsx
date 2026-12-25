import { router } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { OncePopup } from '@/components/once-popup';
import {
  Button,
  ErrorState,
  IconButton,
  IconTile,
  InlineError,
  MenuGroup,
  MenuItem,
  Sheet,
  TileRow,
  Txt,
} from '@/components/ui';
import type { CourseMember } from '@/contracts';
import { useBlockUser } from '@/features/moderation/moderation-api';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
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

/** Link chia sẻ của khoá. Tách khỏi bảng vì nút "Gửi link" ghim ở đáy màn, ngoài vùng cuộn. */
export function useShareLinkSender(courseId: string, courseTitle: string, enabled: boolean) {
  const link = useShareLink(courseId, enabled);
  const createLink = useCreateShareLink(courseId);
  const [error, setError] = useState<unknown>(null);
  /** Link chỉ được tạo khi chủ khoá chọn một cách chia sẻ, không tạo sẵn lúc mở màn. */
  const ensureUrl = async () => {
    // Chưa biết đã có link chưa thì hỏi trước: tạo mới sẽ làm link cũ hết hiệu lực.
    const known = link.data ?? (await link.refetch({ throwOnError: true })).data;
    const made = known?.link ?? (await createLink.mutateAsync(undefined)).link;
    if (!made) throw new Error('Chưa tạo được link chia sẻ, vui lòng thử lại.');
    return made.url;
  };
  const send = async () => {
    setError(null);
    try {
      const to = await ensureUrl();
      await Share.share({ message: `Khoá học "${courseTitle}" trên LEARN:\n${to}` });
    } catch (e) {
      setError(e);
    }
  };
  return {
    url: link.data?.link?.url ?? null,
    ensureUrl,
    send: () => void send(),
    sending: createLink.isPending,
    error,
    refetch: link.refetch,
  };
}

/** Chủ khoá học: các cách chia sẻ tại chỗ, người đang học. */
export function SharePanel({
  courseId,
  share: { url, ensureUrl },
}: {
  courseId: string;
  share: ReturnType<typeof useShareLinkSender>;
}) {
  const p = usePalette();
  const members = useCourseMembers(courseId, true);
  const remove = useRemoveMember(courseId);
  const revokeLink = useRevokeShareLink(courseId);
  const nearby = useNearbySend(url, ensureUrl);
  const nfc = useNfcWrite(url, ensureUrl);

  const block = useBlockUser();
  const [picked, setPicked] = useState<CourseMember | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const fromMenu = (run: (m: CourseMember) => void) => () => {
    setMenuOpen(false);
    if (picked) run(picked);
  };

  const error = remove.error ?? revokeLink.error ?? block.error;
  const turnOffLink = async () => {
    const ok = await confirmAction({
      title: 'Tắt link chia sẻ?',
      message: 'Ai chưa mở link sẽ không vào được nữa. Người đang học vẫn học tiếp.',
      confirmLabel: 'Tắt link',
    });
    if (!ok) return;
    nearby.stop();
    revokeLink.mutate(undefined);
  };
  const removeMember = async (userId: string, name: string) => {
    const ok = await confirmAction({
      title: `Gỡ ${name}?`,
      message: url
        ? 'Link chia sẻ còn bật nên người này vẫn vào lại được. Muốn chặn hẳn thì chọn Chặn.'
        : 'Người này sẽ không mở được khoá học nữa.',
      confirmLabel: 'Gỡ',
    });
    if (ok) remove.mutate(userId);
  };
  const blockMember = async (userId: string, name: string) => {
    const ok = await confirmAction({
      title: `Chặn ${name}?`,
      message:
        'Người này bị gỡ khỏi mọi khoá của bạn và không vào lại được. Bạn cũng mất các khoá người này chia sẻ. Bỏ chặn ở Tài khoản và bảo mật.',
      confirmLabel: 'Chặn',
    });
    if (ok) block.mutate(userId);
  };

  return (
    <View style={{ gap: space.md }}>
      <TileRow>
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
      {nfc.state === 'waiting' && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          Chạm thẻ NFC vào mặt sau máy và giữ yên.
        </Txt>
      )}
      {nfc.state === 'done' && (
        <OncePopup
          icon="nfc"
          title="Đã ghi thẻ"
          message="Ai chạm thẻ này bằng máy Android có LEARN sẽ mở khoá học."
        />
      )}
      {[nearby.error, nfc.error].map((e, i) => e && <InlineError key={i}>{e}</InlineError>)}
      {Boolean(error) && (
        <InlineError>{errorText(error, 'Không thực hiện được, vui lòng thử lại.')}</InlineError>
      )}

      <View style={styles.row}>
        <Txt variant="bodyStrong" style={{ flex: 1 }}>
          {`Người đang học${members.data ? ` (${members.data.members.length})` : ''}`}
        </Txt>
        {url && (
          <Button
            label="Tắt link"
            size="sm"
            variant="ghost"
            loading={revokeLink.isPending}
            onPress={() => void turnOffLink()}
          />
        )}
      </View>
      {members.data?.members.length === 0 && (
        <Txt variant="small" tone="subtle">
          Chưa có ai tham gia.
        </Txt>
      )}
      {!members.data && !members.isLoading && (
        <ErrorState
          title="Không tải được danh sách người học"
          description={errorText(members.error, 'Vui lòng thử lại.')}
          onRetry={() => void members.refetch()}
        />
      )}
      {members.data?.members.map((m) => (
        <View key={m.userId} style={[styles.member, { borderColor: p.line }]}>
          <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
            {m.displayName}
          </Txt>
          <IconButton
            icon="more"
            label={`Tuỳ chọn cho ${m.displayName}`}
            disabled={remove.isPending || block.isPending}
            onPress={() => {
              setPicked(m);
              setMenuOpen(true);
            }}
          />
        </View>
      ))}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <MenuGroup>
          <MenuItem
            icon="logout"
            label="Gỡ khỏi khoá"
            onPress={fromMenu((m) => void removeMember(m.userId, m.displayName))}
          />
          <MenuItem
            icon="flag"
            label="Báo cáo"
            onPress={fromMenu((m) => router.push(routes.report('USER', m.userId, m.displayName)))}
          />
        </MenuGroup>
        <MenuGroup>
          <MenuItem
            icon="prohibit"
            label="Chặn"
            tone="bad"
            onPress={fromMenu((m) => void blockMember(m.userId, m.displayName))}
          />
        </MenuGroup>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: space.sm },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
