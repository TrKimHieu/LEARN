import type { Concept } from '@learn/contracts';
import { StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Burst, Reaction } from '@/components/motion';
import { Txt } from '@/components/ui';
import { PopIn } from '@/components/ui/pop-in';
import { TermText } from '@/features/study/components/term-text';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { type Answer, passageOf, type Question } from '../answers';
import { questionTypeOf } from '../question-types/registry';
import { isMilestone, type Verdict } from '../verdict';
import { isRTL } from '@/i18n/direction';

/** Đề dài thì chữ thường để bong bóng không choán hết màn. */
const LONG_PROMPT = 110;

/**
 * Một câu hỏi chiếm cả màn (luyện từng câu): mascot nói câu hỏi trong bong bóng, ô trả lời nằm rời
 * bên dưới. Làm kiểu kiểm tra dùng `QuestionCard` vì nhiều câu nối nhau.
 */
export function QuestionStage({
  index,
  question,
  value,
  onChange,
  concepts,
  verdict,
  streak = 0,
}: {
  index: number;
  question: Question;
  value: Answer | undefined;
  onChange: (a: Answer) => void;
  /** Thuật ngữ của khoá: gạch chân trong đề, chạm để xem định nghĩa. */
  concepts?: readonly Concept[];
  verdict?: Verdict;
  /** Chuỗi đúng tính cả câu này: tới mốc thì mascot ăn mừng lớn hơn. */
  streak?: number;
}) {
  const p = usePalette();
  const passage = passageOf(question);
  const { Input } = questionTypeOf(question.type);
  const milestone = Boolean(verdict?.isCorrect) && isMilestone(streak);
  const mascot = verdict
    ? verdict.isCorrect
      ? milestone
        ? 'celebrate'
        : 'happy'
      : 'sad'
    : value
      ? 'excited'
      : 'listening';
  return (
    <View style={{ gap: space.xl }}>
      <View style={styles.row}>
        {/* Mascot đứng nguyên chỗ hỏi; chấm xong thì đổi mặt và nảy tại chỗ. */}
        <PopIn key={verdict ? 'after' : 'before'} active={Boolean(verdict)}>
          {verdict?.isCorrect && <Burst big={milestone} />}
          <Mascot state={mascot} size={72} />
        </PopIn>
        <View style={[styles.bubble, { borderColor: p.line, backgroundColor: p.panel }]}>
          <View style={[styles.tail, { borderColor: p.line, backgroundColor: p.panel }]} />
          <TermText
            text={question.prompt}
            concepts={concepts}
            variant={question.prompt.length > LONG_PROMPT ? 'body' : 'heading'}
          />
        </View>
      </View>
      {passage && (
        <View style={[styles.passage, { backgroundColor: p.muted }]}>
          <Txt>{passage}</Txt>
        </View>
      )}
      <Reaction mark={verdict && (verdict.isCorrect ? 'ok' : 'bad')}>
        <Input
          index={index}
          question={question}
          value={value}
          onChange={onChange}
          verdict={verdict}
        />
      </Reaction>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  bubble: { flex: 1, borderWidth: 2, borderRadius: radius.card, padding: space.lg },
  tail: {
    position: 'absolute',
    left: -9,
    top: '50%',
    width: 16,
    height: 16,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: isRTL ? '-45deg' : '45deg' }],
  },
  passage: { borderRadius: radius.control, padding: space.md },
});
