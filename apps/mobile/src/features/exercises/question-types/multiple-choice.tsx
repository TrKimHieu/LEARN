import { StyleSheet, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { correctOptionId } from '../answers';
import { markOf } from '../verdict';
import { LetterChip, Option } from './choice';
import type { QuestionInputProps, QuestionReviewProps, QuestionTypeModule } from './types';
import { tr } from '@/i18n';

function Input({ index, question, value, onChange, verdict }: QuestionInputProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={tr('Câu {0}', index)}
      style={{ gap: space.md }}
    >
      {question.options.map((opt) => {
        const selected = value?.type === 'MULTIPLE_CHOICE' && value.optionId === opt.id;
        const mark = markOf(verdict, selected, correctOptionId(verdict?.correctAnswer) === opt.id);
        return (
          <Option
            key={opt.id}
            selected={selected}
            mark={mark}
            label={`${opt.label}. ${opt.content}`}
            onPress={() =>
              onChange({ type: 'MULTIPLE_CHOICE', questionId: question.id, optionId: opt.id })
            }
          >
            <LetterChip selected={selected} mark={mark}>
              {opt.label}
            </LetterChip>
            <Txt variant="body" style={{ flex: 1 }}>
              {opt.content}
            </Txt>
          </Option>
        );
      })}
    </View>
  );
}

function Review({ question, given, correct }: QuestionReviewProps) {
  const p = usePalette();
  const correctId = correctOptionId(correct);
  return (
    <View style={{ gap: space.sm }}>
      {question.options.map((opt) => {
        const chosen = given?.type === 'MULTIPLE_CHOICE' && given.optionId === opt.id;
        const right = correctId === opt.id;
        // Lựa chọn sai thêm viền đứt và mọi ô đều có chữ: không chỉ dựa vào màu (ADR 015).
        return (
          <View
            key={opt.id}
            style={[
              styles.reviewOption,
              {
                borderColor: right ? p.okLine : chosen ? p.badLine : p.line,
                borderWidth: right || chosen ? 2 : 1,
                borderStyle: chosen && !right ? 'dashed' : 'solid',
                backgroundColor: right ? p.okSoft : chosen ? p.badSoft : p.panel,
              },
            ]}
          >
            <LetterChip selected={false}>{opt.label}</LetterChip>
            <View style={{ flex: 1, gap: space.xs }}>
              <Txt variant="small">{opt.content}</Txt>
              {right && (
                <View style={styles.inline}>
                  <Icon name="check" size={13} weight="bold" color={p.ok} />
                  <Txt variant="caption">{tr('Đáp án đúng')}</Txt>
                </View>
              )}
              {chosen && !right && (
                <View style={styles.inline}>
                  <Icon name="x" size={13} weight="bold" color={p.bad} />
                  <Txt variant="caption">{tr('Bạn chọn')}</Txt>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export const multipleChoice: QuestionTypeModule = { Input, Review };

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.control,
  },
});
