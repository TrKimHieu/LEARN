import { View } from 'react-native';
import { Txt } from '@/components/ui';
import { space } from '@/theme/tokens';
import { correctPairs } from '../answers';
import { markOf } from '../verdict';
import { payloadOf, setPair } from './arrange';
import { Option } from './choice';
import type { QuestionInputProps, QuestionTypeModule } from './types';
import { tr } from '@/i18n';

/** Nối cặp: mỗi vế trái chọn một vế phải (chạm, không kéo thả). */
function Input({ index, question, value, onChange, verdict }: QuestionInputProps) {
  const payload = payloadOf(question, 'left');
  if (!payload) return <Txt variant="caption">{tr('Không tải được dữ liệu câu nối.')}</Txt>;
  const pairs = value?.type === 'MATCHING' ? value.pairs : [];
  const isPair = (list: { left: string; right: string }[], l: string, r: string) =>
    list.some((p) => p.left === l && p.right === r);
  const right = correctPairs(verdict?.correctAnswer);
  return (
    <View accessibilityLabel={tr('Câu {0}: nối cặp', index)} style={{ gap: space.md }}>
      {payload.left.map((l) => (
        <View key={l} style={{ gap: space.xs }}>
          <Txt variant="bodyStrong">{l}</Txt>
          <View
            role="radiogroup"
            accessibilityLabel={tr('Nối với {0}', l)}
            style={{ gap: space.xs }}
          >
            {payload.right.map((r) => (
              <Option
                key={r}
                selected={isPair(pairs, l, r)}
                mark={markOf(verdict, isPair(pairs, l, r), isPair(right, l, r))}
                label={tr('{0} nối với {1}', l, r)}
                onPress={() =>
                  onChange({
                    type: 'MATCHING',
                    questionId: question.id,
                    pairs: setPair(pairs, payload.left, l, r),
                  })
                }
              >
                <Txt>{r}</Txt>
              </Option>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export const matching: QuestionTypeModule = { Input };
