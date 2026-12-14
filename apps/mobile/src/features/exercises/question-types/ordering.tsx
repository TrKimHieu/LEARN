import { useEffect } from 'react';
import { View } from 'react-native';
import { IconButton, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { moveItem, payloadOf } from './arrange';
import type { QuestionInputProps, QuestionTypeModule } from './types';

/** Sắp xếp: nút lên/xuống từng bước (thay kéo thả — bấm được bằng trình đọc màn hình). */
function Input({ index, question, value, onChange }: QuestionInputProps) {
  const p = usePalette();
  const payload = payloadOf(question, 'steps');
  // Thứ tự đang hiện chính là câu trả lời: ghi ngay để nộp/kiểm "như đang thấy" được.
  useEffect(() => {
    if (!value && payload)
      onChange({ type: 'ORDERING', questionId: question.id, order: payload.steps });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ một lần khi câu hiện ra
  }, [question.id]);
  if (!payload) return <Txt variant="caption">Không tải được dữ liệu câu sắp xếp.</Txt>;
  const order = value?.type === 'ORDERING' ? value.order : payload.steps;
  const move = (i: number, dir: -1 | 1) =>
    onChange({ type: 'ORDERING', questionId: question.id, order: moveItem(order, i, dir) });
  return (
    <View accessibilityLabel={`Câu ${index}: sắp xếp`} style={{ gap: space.xs }}>
      {order.map((step, i) => (
        <View
          key={step}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            borderWidth: 1,
            borderColor: p.line,
            borderRadius: radius.control,
            backgroundColor: p.panel,
            paddingLeft: space.md,
          }}
        >
          <Txt style={{ flex: 1 }}>{`${i + 1}. ${step}`}</Txt>
          <IconButton
            icon="chevron-up"
            label={`Đưa "${step}" lên`}
            disabled={i === 0}
            onPress={() => move(i, -1)}
          />
          <IconButton
            icon="chevron-down"
            label={`Đưa "${step}" xuống`}
            disabled={i === order.length - 1}
            onPress={() => move(i, 1)}
          />
        </View>
      ))}
    </View>
  );
}

export const ordering: QuestionTypeModule = { Input };
