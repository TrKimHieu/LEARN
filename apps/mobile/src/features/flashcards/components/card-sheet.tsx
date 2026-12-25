import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import type { Flashcard } from '@/contracts';
import { Button, Field, InlineError, Sheet, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { confirmDiscard } from '@/lib/use-unsaved';
import { space } from '@/theme/tokens';
import { CARD_LIMITS, counter, sideError } from '../card-limits';
import { useCreateCard, useDecks, useDeleteCard, usePatchCard } from '../flashcards-api';
import { tr } from '@/i18n';

type Props = { onClose: () => void; deckId: string; card: Flashcard | null };

/** Bảng thêm (`card === null`) hoặc sửa, chuyển bộ, xoá một thẻ. */
export function CardSheet({ open, ...props }: Props & { open: boolean }) {
  const dirty = useRef(false);
  const close = async () => {
    if (dirty.current && !(await confirmDiscard())) return;
    props.onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={() => void close()}
      title={props.card ? tr('Sửa thẻ') : tr('Thêm thẻ')}
    >
      {/* `key`: mỗi lần mở một thẻ là một form mới, chữ của thẻ trước không sót lại. */}
      {open && (
        <CardForm key={props.card?.id ?? 'new'} {...props} onDirty={(v) => (dirty.current = v)} />
      )}
    </Sheet>
  );
}

function CardForm({
  onClose,
  deckId,
  card,
  onDirty,
}: Props & { onDirty: (dirty: boolean) => void }) {
  const create = useCreateCard(deckId);
  const patch = usePatchCard();
  const remove = useDeleteCard();
  const decks = useDecks();
  const [front, setFront] = useState(card?.front ?? '');
  const [back, setBack] = useState(card?.back ?? '');
  const dirty = front !== (card?.front ?? '') || back !== (card?.back ?? '');
  useEffect(() => {
    onDirty(dirty);
  });
  const [added, setAdded] = useState(0);
  const [moving, setMoving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const others = (decks.data?.decks ?? []).filter((d) => d.id !== deckId);

  async function save() {
    const invalid = sideError(front, back);
    if (invalid) return setErr(invalid);
    setErr(null);
    const input = { front: front.trim(), back: back.trim() };
    try {
      if (card) {
        await patch.mutateAsync({ cardId: card.id, ...input });
        onClose();
      } else {
        await create.mutateAsync(input);
        // Giữ bảng mở để gõ luôn thẻ tiếp theo.
        setFront('');
        setBack('');
        setAdded((n) => n + 1);
      }
    } catch (e) {
      setErr(errorText(e, tr('Không lưu được thẻ, vui lòng thử lại.')));
    }
  }

  function move(target: Flashcard, to: string) {
    const invalid = dirty && sideError(front, back);
    if (invalid) return setErr(invalid);
    // Chữ đang sửa đi cùng thẻ, không bị bỏ lại khi bảng đóng.
    const edits = dirty ? { front: front.trim(), back: back.trim() } : {};
    patch.mutate(
      { cardId: target.id, deckId: to, ...edits },
      {
        onSuccess: onClose,
        onError: (e) => setErr(errorText(e, tr('Không chuyển được thẻ, vui lòng thử lại.'))),
      },
    );
  }

  async function report(target: Flashcard) {
    if (dirty && !(await confirmDiscard())) return;
    onClose();
    router.push(routes.report('CARD', target.id));
  }

  async function del(target: Flashcard) {
    const ok = await confirmAction({
      title: tr('Xoá thẻ này?'),
      message: tr('Lịch ôn của thẻ cũng mất.'),
      confirmLabel: tr('Xoá'),
    });
    if (ok)
      remove.mutate(target.id, {
        onSuccess: onClose,
        onError: (e) => setErr(errorText(e, tr('Không xoá được thẻ, vui lòng thử lại.'))),
      });
  }

  return (
    <>
      <Field
        label={tr('Mặt trước')}
        value={front}
        onChangeText={setFront}
        multiline
        maxLength={CARD_LIMITS.front}
        hint={counter(front, CARD_LIMITS.front)}
      />
      <Field
        label={tr('Mặt sau')}
        value={back}
        onChangeText={setBack}
        multiline
        maxLength={CARD_LIMITS.back}
        hint={counter(back, CARD_LIMITS.back)}
      />
      {err && <InlineError>{err}</InlineError>}
      {added > 0 && !err && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          {tr('Đã thêm {0} thẻ', added)}
        </Txt>
      )}
      <Button
        label={tr('Lưu thẻ')}
        fullWidth
        loading={create.isPending || patch.isPending}
        onPress={() => void save()}
      />
      {card && others.length > 0 && (
        <Button
          label={tr('Chuyển bộ')}
          variant="secondary"
          fullWidth
          onPress={() => setMoving((v) => !v)}
        />
      )}
      {card && moving && (
        <>
          <Txt variant="smallStrong">{tr('Chuyển sang bộ')}</Txt>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm }}
          >
            {others.map((o) => (
              <Button
                key={o.id}
                label={o.title}
                size="sm"
                variant="secondary"
                disabled={patch.isPending}
                onPress={() => move(card, o.id)}
              />
            ))}
          </ScrollView>
        </>
      )}
      {card && (
        <Button
          label={tr('Xoá thẻ')}
          variant="ghost"
          icon="trash"
          accessibilityLabel={tr('Xoá thẻ {0}', card.front)}
          onPress={() => void del(card)}
        />
      )}
      {card && (
        <Button
          label={tr('Báo cáo nội dung')}
          variant="ghost"
          icon="flag"
          onPress={() => void report(card)}
        />
      )}
    </>
  );
}
