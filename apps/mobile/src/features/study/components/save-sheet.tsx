import { useRef, useState } from 'react';
import { Button, Field, InlineError, Sheet } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { confirmDiscard } from '@/lib/use-unsaved';
import { findBookmark, useBookmarks, useRemoveBookmark, useSaveBookmark } from '../study-api';
import { tr } from '@/i18n';

const NOTE_MAX = 1000;

export interface SaveTarget {
  lessonId: string;
  questionId?: string;
}

/** Lưu bài học hoặc câu hỏi kèm ghi chú; mục đã lưu thì sửa ghi chú hoặc bỏ lưu. */
export function SaveSheet({ target, onClose }: { target: SaveTarget | null; onClose: () => void }) {
  const list = useBookmarks().data?.bookmarks;
  const saved = target ? findBookmark(list, target.lessonId, target.questionId) : undefined;
  const dirty = useRef(false);
  const done = () => {
    dirty.current = false;
    onClose();
  };
  const close = async () => {
    if (dirty.current && !(await confirmDiscard())) return;
    done();
  };
  return (
    <Sheet
      open={target !== null}
      onClose={() => void close()}
      title={saved ? tr('Đã lưu') : tr('Lưu lại')}
    >
      {target && (
        <SaveForm
          key={`${target.questionId ?? target.lessonId}:${saved?.id ?? ''}`}
          target={target}
          savedId={saved?.id}
          initialNote={saved?.note ?? ''}
          onClose={done}
          onDirty={(v) => (dirty.current = v)}
        />
      )}
    </Sheet>
  );
}

function SaveForm({
  target,
  savedId,
  initialNote,
  onClose,
  onDirty,
}: {
  target: SaveTarget;
  savedId?: string;
  initialNote: string;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [note, setNote] = useState(initialNote);
  const save = useSaveBookmark();
  const remove = useRemoveBookmark();
  const error = save.error ?? remove.error;
  return (
    <>
      <Field
        label={tr('Ghi chú')}
        value={note}
        onChangeText={(v) => {
          setNote(v);
          onDirty(v !== initialNote);
        }}
        multiline
        maxLength={NOTE_MAX}
      />
      {error && (
        <InlineError>{errorText(error, tr('Không lưu được, vui lòng thử lại.'))}</InlineError>
      )}
      <Button
        label={tr('Lưu')}
        icon="bookmark"
        fullWidth
        loading={save.isPending}
        onPress={() => save.mutate({ ...target, note: note.trim() }, { onSuccess: onClose })}
      />
      {savedId && (
        <Button
          label={tr('Bỏ lưu')}
          variant="ghost"
          fullWidth
          loading={remove.isPending}
          onPress={() => remove.mutate(savedId, { onSuccess: onClose })}
        />
      )}
    </>
  );
}
