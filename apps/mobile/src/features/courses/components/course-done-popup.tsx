import { Modal, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Confetti } from '@/components/celebrate';
import { Mascot } from '@/components/mascot';
import { Button, InlineError, Txt } from '@/components/ui';
import { PopIn } from '@/components/ui/pop-in';
import { useShareLinkSender } from '@/features/sharing/share-panel';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { useCourse } from '../courses-api';

/** Thông báo hoàn tất khoá: hiện khi vừa xong bài cuối, và mở lại được từ trang khoá để chia sẻ. */
export function CourseDonePopup({ courseId, onClose }: { courseId: string; onClose: () => void }) {
  const p = usePalette();
  const course = useCourse(courseId).data;
  const title = course?.title ?? '';
  const isOwner = course?.access === 'OWNER';
  const link = useShareLinkSender(courseId, title, isOwner);
  // Chỉ chủ khoá tạo được link; người học chia sẻ thành tích.
  const share = () =>
    isOwner
      ? link.send()
      : void Share.share({ message: `Mình vừa học hết khoá "${title}" trên LEARN!` }).catch(
          () => undefined,
        );
  const average = course?.stats.averageScore;
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.backdrop, { backgroundColor: p.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: p.panel, borderColor: p.line }]}
        >
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body}>
            <PopIn>
              <View style={[styles.halo, { backgroundColor: p.amberSoft }]}>
                <Mascot state="celebrate" size={112} />
              </View>
            </PopIn>
            <Txt variant="title" accessibilityRole="header" style={styles.center}>
              Bạn đã học hết khoá!
            </Txt>
            <Txt variant="bodyStrong" style={styles.center}>
              {title}
            </Txt>
            {course && (
              <Txt tone="subtle" style={styles.center}>
                {`${course.stats.totalLessons} bài${
                  average == null ? '' : ` · Điểm trung bình ${Math.round(average)}`
                }`}
              </Txt>
            )}
          </ScrollView>
          {Boolean(link.error) && (
            <InlineError>
              {errorText(link.error, 'Không chia sẻ được, vui lòng thử lại.')}
            </InlineError>
          )}
          <View style={{ gap: space.sm }}>
            <Button label="Tuyệt vời" fullWidth onPress={onClose} />
            <Button
              label="Chia sẻ"
              icon="share"
              variant="secondary"
              fullWidth
              disabled={!course}
              loading={link.sending}
              onPress={share}
            />
          </View>
        </View>
        <Confetti fire={1} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    gap: space.xl,
    padding: space.xl,
    borderRadius: radius.panel,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  body: { alignItems: 'center', gap: space.sm },
  halo: { padding: space.lg, borderRadius: radius.pill, marginBottom: space.xs },
  center: { textAlign: 'center' },
});
