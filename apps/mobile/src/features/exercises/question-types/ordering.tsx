import { useEffect } from 'react';
import { View } from 'react-native';
import { Icon, IconButton, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { playFeedback } from '@/lib/feedback';
import { radius, space } from '@/theme/tokens';
import { correctOrder } from '../answers';
import { markOf } from '../verdict';
import { moveItem, payloadOf } from './arrange';
import type { QuestionInputProps, QuestionTypeModule } from './types';
import { tr } from '@/i18n';

/** Sắp xếp: nút lên/xuống từng bước (thay kéo thả — bấm được bằng trình đọc màn hình). */
function Input({ index, question, value, onChange, verdict }: QuestionInputProps) {
  const p = usePalette();
  const payload = payloadOf(question, 'steps');
  // Thứ tự đang hiện chính là câu trả lời: ghi ngay để nộp/kiểm "như đang thấy" được.
  useEffect(() => {
    if (!value && payload)
      onChange({ type: 'ORDERING', questionId: question.id, order: payload.steps });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ một lần khi câu hiện ra
  }, [question.id]);
  if (!payload) return <Txt variant="caption">{tr('Không tải được dữ liệu câu sắp xếp.')}</Txt>;
  const order = value?.type === 'ORDERING' ? value.order : payload.steps;
  const move = (i: number, dir: -1 | 1) => {
    playFeedback('select');
    onChange({ type: 'ORDERING', questionId: question.id, order: moveItem(order, i, dir) });
  };
  const right = correctOrder(verdict?.correctAnswer);
  const marks = order.map((step, i) => markOf(verdict, true, right[i] === step));
  return (
    <View accessibilityLabel={tr('Câu {0}: sắp xếp', index)} style={{ gap: space.xs }}>
      {order.map((step, i) => (
        <View
          key={step}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            borderWidth: marks[i] ? 2 : 1,
            borderColor: marks[i] === 'ok' ? p.okLine : marks[i] === 'bad' ? p.badLine : p.line,
            borderRadius: radius.control,
            backgroundColor:
              marks[i] === 'ok' ? p.okSoft : marks[i] === 'bad' ? p.badSoft : p.panel,
            minHeight: 44,
            paddingRight: marks[i] ? space.md : 0,
            paddingLeft: space.md,
          }}
        >
          <Txt style={{ flex: 1 }}>{`${i + 1}. ${step}`}</Txt>
          {marks[i] ? (
            <Icon
              name={marks[i] === 'ok' ? 'check' : 'x'}
              size={18}
              weight="bold"
              color={marks[i] === 'ok' ? p.ok : p.bad}
            />
          ) : (
            <>
              <IconButton
                icon="chevron-up"
                label={tr('Đưa "{0}" lên', step)}
                disabled={i === 0}
                onPress={() => move(i, -1)}
              />
              <IconButton
                icon="chevron-down"
                label={tr('Đưa "{0}" xuống', step)}
                disabled={i === order.length - 1}
                onPress={() => move(i, 1)}
              />
            </>
          )}
        </View>
      ))}
    </View>
  );
}

export const ordering: QuestionTypeModule = { Input };
