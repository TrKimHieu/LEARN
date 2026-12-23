import type { Concept } from '@learn/contracts';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { TermText } from '@/features/study/components/term-text';
import { passageOf, type Answer, type Question } from '../answers';
import { questionTypeOf } from '../question-types/registry';

export function QuestionCard({
  index,
  question,
  value,
  onChange,
  missing,
  concepts,
}: {
  index: number;
  question: Question;
  value: Answer | undefined;
  onChange: (a: Answer) => void;
  missing: boolean;
  /** Thuật ngữ của khoá: gạch chân trong đề, chạm để xem định nghĩa. */
  concepts?: readonly Concept[];
}) {
  const p = usePalette();
  const passage = passageOf(question);
  const { Input } = questionTypeOf(question.type);
  return (
    <Card
      emphasis={missing ? 'strong' : 'none'}
      style={[{ gap: space.md }, missing && { backgroundColor: p.panel2 }]}
    >
      <View style={styles.inline}>
        <Txt variant="bodyStrong" tone="subtle" style={{ alignSelf: 'flex-start' }}>
          {index}.
        </Txt>
        <TermText
          text={question.prompt}
          concepts={concepts}
          variant="bodyStrong"
          style={{ flex: 1 }}
        />
      </View>
      {passage && (
        <View style={[styles.passage, { borderColor: p.primary, backgroundColor: p.panel2 }]}>
          <Txt>{passage}</Txt>
        </View>
      )}
      {missing && (
        <View style={styles.inline}>
          <Icon name="alert" size={14} />
          <Txt variant="caption">Câu này chưa được trả lời.</Txt>
        </View>
      )}
      <Input index={index} question={question} value={value} onChange={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create({
  passage: { borderLeftWidth: 4, borderRadius: 8, padding: space.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
