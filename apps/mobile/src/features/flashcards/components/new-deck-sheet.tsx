import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Sheet } from '@/components/ui';
import { CARD_LIMITS } from '@/features/flashcards/card-limits';
import { useCreateDeck } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';
import { CourseChips } from './course-chips';
import { tr } from '@/i18n';

/** Tạo bộ thẻ (G7 §5.5): chỉ mở khi người dùng bấm "Bộ thẻ mới", tạo xong vào thẳng bộ thẻ. */
export function NewDeckSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateDeck();
  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onCreate() {
    const trimmed = name.trim();
    if (!trimmed) return setError(tr('Vui lòng nhập tên bộ thẻ.'));
    setError(null);
    try {
      const deck = await create.mutateAsync({ title: trimmed, ...(courseId ? { courseId } : {}) });
      setName('');
      setCourseId(null);
      onClose();
      router.push(routes.deck(deck.id));
    } catch (e) {
      setError(errorText(e, tr('Không tạo được bộ thẻ, vui lòng thử lại.')));
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={tr('Bộ thẻ mới')}>
      <View style={{ gap: space.md }}>
        <Field
          label={tr('Tên bộ thẻ')}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          maxLength={CARD_LIMITS.title}
          error={error ?? undefined}
          autoFocus
        />
        <CourseChips value={courseId} onChange={setCourseId} />
        <Button
          label={tr('Tạo bộ thẻ')}
          icon="plus"
          fullWidth
          loading={create.isPending}
          onPress={() => void onCreate()}
        />
      </View>
    </Sheet>
  );
}
