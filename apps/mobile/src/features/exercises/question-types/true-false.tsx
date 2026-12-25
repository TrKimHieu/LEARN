import { View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { correctValue } from '../answers';
import { markOf } from '../verdict';
import { Option } from './choice';
import type { QuestionInputProps, QuestionTypeModule } from './types';
import { tr } from '@/i18n';

function Input({ index, question, value, onChange, verdict }: QuestionInputProps) {
  const p = usePalette();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={tr('Câu {0}', index)}
      style={{ flexDirection: 'row', gap: space.sm }}
    >
      {[true, false].map((v) => {
        const selected = value?.type === 'TRUE_FALSE' && value.value === v;
        const mark = markOf(verdict, selected, correctValue(verdict?.correctAnswer) === v);
        return (
          <View key={String(v)} style={{ flex: 1 }}>
            <Option
              selected={selected}
              mark={mark}
              label={v ? tr('Đúng') : tr('Sai')}
              onPress={() => onChange({ type: 'TRUE_FALSE', questionId: question.id, value: v })}
              center
            >
              {/* Đã chấm thì chỉ còn dấu đúng/sai của kết quả, tránh hai dấu ngược nhau trên một ô. */}
              {!mark && <Icon name={v ? 'check' : 'x'} size={16} color={p.fgSubtle} />}
              <Txt variant="bodyStrong">{v ? tr('Đúng') : tr('Sai')}</Txt>
            </Option>
          </View>
        );
      })}
    </View>
  );
}

export const trueFalse: QuestionTypeModule = { Input };
