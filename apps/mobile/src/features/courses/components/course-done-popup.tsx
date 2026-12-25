import { Modal, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Confetti } from '@/components/celebrate';
import { Mascot } from '@/components/mascot';
import { Button, InlineError, Txt } from '@/components/ui';
import { PopIn } from '@/components/ui/pop-in';
import { useShareLinkSender } from '@/features/sharing/share-panel';
import { errorText } from '@/lib/api-client';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { useCourse } from '../courses-api';
import { tr } from '@/i18n';

/** Thông báo hoàn tất khoá: hiện khi vừa xong bài cuối, và mở lại được từ trang khoá để chia sẻ. */
export function CourseDonePopup({ courseId, onClose }: { courseId: string; onClose: () => void }) {
  const p = usePalette();
  const { shortHeight } = useLayout();
  const course = useCourse(courseId).data;
  const title = course?.title ?? '';
  const isOwner = course?.access === 'OWNER';
  const link = useShareLinkSender(courseId, title, isOwner);
  // Chỉ chủ khoá tạo được link; người học chia sẻ thành tích.
  const share = () =>
    isOwner
      ? link.send()
      : void Share.share({ message: tr('Mình vừa học hết khoá "{0}" trên LEARN!', title) }).catch(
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
            {/* Màn ngang: nhường chỗ cho chữ. */}
            {!shortHeight && (
              <PopIn>
                <View style={[styles.halo, { backgroundColor: p.amberSoft }]}>
                  <Mascot state="celebrate" size={112} />
                </View>
              </PopIn>
            )}
            <Txt variant="title" accessibilityRole="header" style={styles.center}>
              {tr('Bạn đã học hết khoá!')}
            </Txt>
            <Txt variant="bodyStrong" style={styles.center}>
              {title}
            </Txt>
            {course && (
              <Txt tone="subtle" style={styles.center}>
                {[
                  tr('{0} bài', course.stats.totalLessons),
                  average != null && tr('Điểm trung bình {0}', Math.round(average)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Txt>
            )}
          </ScrollView>
          {Boolean(link.error) && (
            <InlineError>
              {errorText(link.error, tr('Không chia sẻ được, vui lòng thử lại.'))}
            </InlineError>
          )}
          <View style={{ gap: space.sm }}>
            <Button label={tr('Tuyệt vời')} fullWidth onPress={onClose} />
            <Button
              label={tr('Chia sẻ')}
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
