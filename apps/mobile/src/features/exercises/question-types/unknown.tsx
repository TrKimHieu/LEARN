import { Txt } from '@/components/ui';
import type { QuestionTypeModule } from './types';
import { tr } from '@/i18n';

function Input() {
  return (
    <Txt variant="caption">
      {tr('Dạng câu này cần bản ứng dụng mới hơn. Hãy cập nhật để làm câu này.')}
    </Txt>
  );
}

export const unknownType: QuestionTypeModule = { Input };
