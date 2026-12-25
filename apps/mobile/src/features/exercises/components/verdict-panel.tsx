import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, InlineError, Txt } from '@/components/ui';
import { PopIn } from '@/components/ui/pop-in';
import { QuestionActions } from '@/features/study/components/question-actions';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import type { Question } from '../answers';
import { isMilestone, praise } from '../verdict';
import { tr } from '@/i18n';

/** Phản hồi ngay sau khi chấm một câu: lời khen hoặc đáp án đúng, kèm giải thích. */
export function VerdictPanel({
  lessonId,
  question,
  correct,
  turn = 0,
  streak = 0,
  correctText,
  explanation,
  badge,
}: {
  lessonId: string;
  question: Question;
  correct: boolean;
  /** Lượt chấm thứ mấy trong phiên, để đổi lời khen. */
  turn?: number;
  /** Chuỗi đúng tính cả câu này. */
  streak?: number;
  correctText?: string | null;
  explanation?: string | null;
  badge?: React.ReactNode;
}) {
  const p = usePalette();
  const [actionError, setActionError] = useState<string | null>(null);
  const milestone = correct && isMilestone(streak);
  const color = correct ? p.ok : p.bad;
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <View style={styles.result}>
          <View
            style={styles.inline}
            accessible
            accessibilityLabel={
              milestone
                ? tr('Chính xác, {0}', praise(turn, streak))
                : correct
                  ? tr('Chính xác')
                  : tr('Chưa đúng')
            }
          >
            <PopIn style={[styles.disc, { backgroundColor: color }]}>
              <Icon name={correct ? 'check' : 'x'} size={18} color={p.panel} weight="bold" />
            </PopIn>
            <Txt variant="title" style={{ color, flexShrink: 1 }}>
              {correct ? praise(turn, streak) : tr('Chưa đúng')}
            </Txt>
          </View>
          {badge}
        </View>
        <QuestionActions lessonId={lessonId} question={question} onError={setActionError} />
      </View>
      {actionError && <InlineError>{actionError}</InlineError>}
      {correctText && (
        <Txt variant="bodyStrong" numberOfLines={4}>
          {tr('Đáp án: {0}', correctText)}
        </Txt>
      )}
      {explanation && (
        <Txt variant="small" tone="muted" numberOfLines={5}>
          {explanation}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Căn trên: lời khen dài xuống dòng thì hai nút vẫn ở góc phải.
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  result: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  disc: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
