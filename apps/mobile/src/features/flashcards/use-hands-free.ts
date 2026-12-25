import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { FlashcardAnswerCheck } from '@/contracts';
import { MIC_DENIED, recognitionAvailable, requestMic } from '@/lib/dictation';
import { langOf } from '@/lib/speech';
import { listenOnce, say, silence } from '@/lib/voice';
import type { Grade, SessionCard } from './review-session';
import { parseCommand } from './voice-commands';
import { locale, tr } from '@/i18n';

const KEEP_AWAKE = 'hands-free-review';
/** Chờ thẻ trượt vào hoặc lật xong; đổi thẻ và lật thẻ cũng tự ngắt giọng đọc cũ trong lúc này. */
const SETTLE_MS = 500;
/** Hỏi mức nhớ quá số lần này mà không nghe được câu trả lời thì tắt, để lại nút bấm. */
const MAX_ASK = 3;

const SAY_VERDICT: Record<FlashcardAnswerCheck['verdict'], string> = {
  match: tr('Khớp đáp án.'),
  close: tr('Gần đúng.'),
  miss: tr('Chưa khớp.'),
};

export type HandsFreePhase = 'reading' | 'listening' | 'checking';

/**
 * Ôn thẻ không chạm màn hình: đọc mặt trước, nghe trả lời, so đáp án, lật và đọc mặt sau, rồi hỏi mức
 * nhớ. Người học tự chấm bằng lời; kết quả so chỉ là gợi ý. Chấm xong thì thẻ kế tự bắt đầu.
 */
export function useHandsFree({
  card,
  revealed,
  flip,
  grade,
  check,
}: {
  card: SessionCard | null;
  revealed: boolean;
  flip: () => void;
  /** Trả `false` khi chưa lưu được: dừng lại để người học xử lý bằng nút. */
  grade: (g: Grade) => Promise<boolean>;
  check: (cardId: string, text: string, back: string) => Promise<FlashcardAnswerCheck>;
}) {
  const [on, setOn] = useState(false);
  const [phase, setPhase] = useState<HandsFreePhase>('reading');
  const [heard, setHeard] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [available] = useState(recognitionAvailable);
  const latest = useRef({ card, revealed, flip, grade, check });
  useEffect(() => {
    latest.current = { card, revealed, flip, grade, check };
  });

  const stop = useCallback(() => setOn(false), []);
  const start = useCallback(async () => {
    setError(null);
    if (await requestMic()) setOn(true);
    else setError(MIC_DENIED);
  }, []);

  const cardId = card?.id ?? null;
  const active = on && cardId !== null;
  useEffect(() => {
    if (!on || !cardId) return;
    let live = true;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const listen = async (lang: string) => {
      setPhase('listening');
      const text = await listenOnce(lang);
      if (live) setHeard(text);
      return text;
    };
    const speak = async (text: string, lang?: string) => {
      setPhase('reading');
      await say(text, lang);
    };

    async function run() {
      const { front, back } = latest.current.card!;
      setHeard('');
      await wait(SETTLE_MS);
      let verdict = '';
      if (!latest.current.revealed) {
        if (!live) return;
        await speak(front);
        if (!live) return;
        const answer = await listen(langOf(back));
        if (!live) return;
        if (answer) {
          setPhase('checking');
          // Không so được (lỗi máy chủ) thì vẫn đọc đáp án để người học tự so.
          const result = await latest.current.check(cardId!, answer, back).catch(() => null);
          if (!live) return;
          if (result) verdict = SAY_VERDICT[result.verdict];
        }
        if (!latest.current.revealed) latest.current.flip();
        await wait(SETTLE_MS);
        if (!live) return;
        if (verdict) await speak(verdict, locale);
        if (!live) return;
      }
      await speak(back);
      for (let ask = 0; ask < MAX_ASK; ask++) {
        if (!live) return;
        await speak(tr('Thuộc hay chưa thuộc?'), locale);
        if (!live) return;
        const command = parseCommand(await listen(locale));
        if (!live) return;
        if (command === 'STOP') return setOn(false);
        if (command === 'REPEAT') {
          await speak(front);
          if (!live) return;
          await speak(back);
        } else if (command) {
          if (!(await latest.current.grade(command)) && live) setOn(false);
          return;
        }
      }
      if (live) setOn(false);
    }
    run().catch(() => {
      if (!live) return;
      setError(tr('Không nhận được giọng nói, vui lòng thử lại.'));
      setOn(false);
    });
    return () => {
      live = false;
      silence();
    };
  }, [on, cardId]);

  // Màn hình tắt thì hệ điều hành ngắt micro, nên giữ màn sáng; rời app thì dừng hẳn.
  useEffect(() => {
    if (!active) return;
    void activateKeepAwakeAsync(KEEP_AWAKE).catch(() => undefined);
    const sub = AppState.addEventListener('change', (s) => s === 'background' && setOn(false));
    return () => {
      sub.remove();
      void deactivateKeepAwake(KEEP_AWAKE).catch(() => undefined);
    };
  }, [active]);

  return { available, on: active, phase, heard, error, start, stop };
}
