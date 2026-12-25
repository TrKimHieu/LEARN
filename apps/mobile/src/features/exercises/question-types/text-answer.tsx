import { StyleSheet, TextInput, View } from 'react-native';
import { IconButton, InlineError, Txt } from '@/components/ui';
import { useDictation } from '@/lib/dictation';
import { langOf } from '@/lib/speech';
import { usePalette } from '@/theme/theme';
import { font, radius, space } from '@/theme/tokens';
import { markOf } from '../verdict';
import { payloadOf } from './arrange';
import { Option } from './choice';
import type { QuestionInputProps, QuestionTypeModule } from './types';
import { tr } from '@/i18n';

/** Câu trả lời tự gõ. `multiline`: câu trả lời ngắn cần nhiều dòng; điền chỗ trống chỉ một dòng. */
function textAnswer(type: 'SHORT_ANSWER' | 'FILL_BLANK', multiline: boolean): QuestionTypeModule {
  function Input({ index, question, value, onChange, verdict }: QuestionInputProps) {
    const p = usePalette();
    const text = value && 'text' in value ? value.text : '';
    const mark = markOf(verdict, true, false);
    const input = (
      <TextInput
        value={text}
        onChangeText={(text) => onChange({ type, questionId: question.id, text })}
        placeholder={tr('Nhập câu trả lời…')}
        placeholderTextColor={p.fgSubtle}
        accessibilityLabel={tr('Câu trả lời câu {0}', index)}
        multiline={multiline}
        style={[
          styles.input,
          {
            color: p.fg,
            borderColor: mark === 'ok' ? p.okLine : mark === 'bad' ? p.badLine : p.lineInput,
            borderWidth: mark ? 2 : 1,
            backgroundColor: mark === 'ok' ? p.okSoft : mark === 'bad' ? p.badSoft : p.panel,
            minHeight: multiline ? 88 : 48,
          },
        ]}
      />
    );
    if (!multiline) {
      const bank = payloadOf(question, 'bank')?.bank;
      if (!bank) return input;
      // Ngân hàng từ (G3): chạm một từ để điền; vẫn gõ tay được.
      return (
        <View style={{ gap: space.sm }}>
          {input}
          <View
            accessibilityLabel={tr('Ngân hàng từ')}
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}
          >
            {bank.map((w) => (
              <Option
                key={w}
                selected={text === w}
                mark={text === w ? mark : undefined}
                label={tr('Điền "{0}"', w)}
                onPress={() => onChange({ type, questionId: question.id, text: w })}
              >
                <Txt>{w}</Txt>
              </Option>
            ))}
          </View>
        </View>
      );
    }
    return (
      <Dictated
        input={input}
        text={text}
        lang={langOf(question.prompt)}
        onText={(t) => onChange({ type, questionId: question.id, text: t })}
      />
    );
  }
  return { Input };
}

/** Câu trả lời dài: thêm nút micro nói thay gõ; chữ nhận được ghép vào ô để sửa trước khi nộp. */
function Dictated({
  input,
  text,
  lang,
  onText,
}: {
  input: React.ReactNode;
  text: string;
  lang: string;
  onText: (t: string) => void;
}) {
  const d = useDictation(onText);
  if (!d.available) return input;
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>{input}</View>
        <IconButton
          icon={d.listening ? 'stop' : 'mic'}
          label={d.listening ? tr('Dừng nghe') : tr('Trả lời bằng giọng nói')}
          onPress={() => (d.listening ? d.stop() : void d.start(text, lang))}
        />
      </View>
      {d.error && <InlineError>{d.error}</InlineError>}
    </View>
  );
}

export const shortAnswer = textAnswer('SHORT_ANSWER', true);
export const fillBlank = textAnswer('FILL_BLANK', false);

const styles = StyleSheet.create({
  input: {
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    ...font.regular,
    fontSize: 16,
    textAlignVertical: 'top',
  },
});
