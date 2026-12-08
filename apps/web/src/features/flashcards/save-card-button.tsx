'use client';

import { useState } from 'react';
import { Button, Icon } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { useSaveCardToCourse } from './flashcards-api';

/** "Lưu thành thẻ" cho một câu sai: mặt trước là đề, mặt sau là đáp án (+ lời giải). */
export function SaveCardButton({ courseId, front, back }: { courseId: string; front: string; back: string }) {
  const save = useSaveCardToCourse(courseId);
  const [saved, setSaved] = useState(false);

  if (saved) {
    return (
      <p role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok">
        <Icon name="check" size={15} />
        Đã lưu vào bộ thẻ của khoá
      </p>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        loading={save.isPending}
        onClick={() =>
          save.mutate(
            { front: front.slice(0, 500), back: back.slice(0, 1000) },
            { onSuccess: () => setSaved(true) },
          )
        }
      >
        <Icon name="layers" size={15} />
        Lưu thành thẻ
      </Button>
      {save.isError && (
        <span role="alert" className="text-sm text-bad">
          {errorText(save.error, 'Chưa lưu được, thử lại.')}
        </span>
      )}
    </span>
  );
}
