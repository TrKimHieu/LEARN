import { View } from 'react-native';
import { Txt } from '@/components/ui';
import { space } from '@/theme/tokens';
import { payloadOf, setPair } from './arrange';
import { Option } from './choice';
import type { QuestionInputProps, QuestionTypeModule } from './types';

/** Nối cặp: mỗi vế trái chọn một vế phải (chạm, không kéo thả). */
function Input({ index, question, value, onChange }: QuestionInputProps) {
  const payload = payloadOf(question, 'left');
  if (!payload) return <Txt variant="caption">Không tải được dữ liệu câu nối.</Txt>;
  const pairs = value?.type === 'MATCHING' ? value.pairs : [];
  return (
    <View accessibilityLabel={`Câu ${index}: nối cặp`} style={{ gap: space.md }}>
      {payload.left.map((l) => (
        <View key={l} style={{ gap: space.xs }}>
          <Txt variant="bodyStrong">{l}</Txt>
          <View role="radiogroup" accessibilityLabel={`Nối với ${l}`} style={{ gap: space.xs }}>
            {payload.right.map((r) => (
              <Option
                key={r}
                selected={pairs.some((p) => p.left === l && p.right === r)}
                label={`${l} nối với ${r}`}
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
