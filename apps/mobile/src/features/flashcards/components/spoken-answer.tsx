import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, InlineError, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { useDictation } from '@/lib/dictation';
import { langOf } from '@/lib/speech';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useCheckCardAnswer } from '../flashcards-api';
import { verdictText } from '../spoken-answer-text';
import { tr } from '@/i18n';

/**
 * Nói đáp án trước khi lật thẻ; server so với mặt sau và trả gợi ý.
 * Không tự chấm: người học vẫn vuốt hoặc bấm Thuộc/Chưa thuộc. Đặt `key={cardId}` để mỗi thẻ bắt đầu sạch.
 */
export function SpokenAnswer({ cardId, back }: { cardId: string; back: string }) {
  const p = usePalette();
  const [heard, setHeard] = useState('');
  const check = useCheckCardAnswer();
  const d = useDictation(setHeard);
  const wasListening = useRef(false);

  // Nghe xong một câu thì gửi đi so.
  useEffect(() => {
    if (wasListening.current && !d.listening && heard.trim())
      check.mutate({ cardId, text: heard, back });
    wasListening.current = d.listening;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.listening]);

  if (!d.available) return null;
  const verdict = check.data?.verdict;
  const tone = verdict === 'match' ? p.ok : verdict === 'miss' ? p.bad : p.fg;
  return (
    <View style={{ gap: space.xs }}>
      <Button
        label={d.listening ? tr('Dừng nghe') : tr('Nói đáp án')}
        icon={d.listening ? 'stop' : 'mic'}
        variant="ghost"
        onPress={() => {
          if (d.listening) return d.stop();
          // Nói lại: bỏ chữ và kết quả của lần trước.
          setHeard('');
          check.reset();
          void d.start('', langOf(back));
        }}
      />
      {(heard || d.listening) && (
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          {heard || tr('Đang nghe…')}
        </Txt>
      )}
      {check.isPending && (
        <Txt variant="small" tone="subtle">
          {tr('Đang so đáp án…')}
        </Txt>
      )}
      {verdict && (
        <Txt variant="bodyStrong" style={{ color: tone }} accessibilityLiveRegion="polite">
          {verdictText(verdict, back)}
        </Txt>
      )}
      {d.error && <InlineError>{d.error}</InlineError>}
      {check.error && (
        <InlineError>{errorText(check.error, tr('Chưa so được đáp án.'))}</InlineError>
      )}
    </View>
  );
}
