'use client';

import { useEffect } from 'react';
import type { ExerciseRead, SubmitExerciseInput } from '@learn/contracts';
import { UserText } from '@/components/ui/user-text';
import { Card, Icon, cn } from '@/components/ui';
import type { OptionMark } from './quick-queue';

type Answer = SubmitExerciseInput['answers'][number];
type Question = ExerciseRead['questions'][number];

/**
 * Đáp án đúng chỉ đến sau khi người học đã trả lời: trong `SubmissionResult` khi nộp bài, hoặc
 * trong `CheckResult` khi kiểm tra từng câu `[SPEC]`. Đề bài không bao giờ kèm đáp án.
 *
 * Kiểu trả về từ API là `unknown`, hình dạng thực tế do `exercises.service.ts` quyết
 * định: `{ optionId?, value?, acceptable? }`. Bóc tách phòng thủ để một hình dạng lạ chỉ
 * làm mất phần gợi ý, không làm hỏng cả màn kết quả.
 */
export function describeCorrectAnswer(question: Question, correctAnswer: unknown): string | null {
  if (correctAnswer === null || typeof correctAnswer !== 'object') return null;
  const c = correctAnswer as {
    optionId?: unknown;
    value?: unknown;
    acceptable?: unknown;
    pairs?: unknown;
    order?: unknown;
  };
  if (Array.isArray(c.pairs))
    return (
      (c.pairs as { left: string; right: string }[])
        .map((p) => `${p.left} → ${p.right}`)
        .join(' · ') || null
    );
  if (Array.isArray(c.order))
    return (c.order as string[]).map((s, i) => `${i + 1}. ${s}`).join(' · ') || null;

  if (question.type === 'MULTIPLE_CHOICE' && typeof c.optionId === 'string') {
    const opt = question.options.find((o) => o.id === c.optionId);
    return opt ? `${opt.label}. ${opt.content}` : null;
  }
  if (question.type === 'TRUE_FALSE' && typeof c.value === 'boolean') {
    return c.value ? 'Đúng' : 'Sai';
  }
  if (Array.isArray(c.acceptable)) {
    const list = c.acceptable.filter((x): x is string => typeof x === 'string');
    return list.length > 0 ? list.join(' · ') : null;
  }
  return null;
}

export function correctOptionId(correctAnswer: unknown): string | null {
  if (correctAnswer === null || typeof correctAnswer !== 'object') return null;
  const c = correctAnswer as { optionId?: unknown };
  return typeof c.optionId === 'string' ? c.optionId : null;
}

/** Thanh hành động dính đáy — nằm trên thanh tab mobile, sát đáy từ `md` (khi dock ẩn). */
/** Dải nền lấp khe giữa thanh dính và đáy màn hình, để chữ cuộn bên dưới không lộ ra. */
export const STICKY_MASK =
  'after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-[calc(5.25rem+env(safe-area-inset-bottom,0px))] after:bg-app md:after:h-4';
export const STICKY_BAR = `sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-10 mt-8 md:bottom-4 ${STICKY_MASK}`;
export const STICKY_PANEL =
  'flex items-center gap-4 rounded-card border border-line bg-panel shadow-overlay';

const OPTION_ROW =
  'tactile group/opt mb-1 flex min-h-12 cursor-pointer items-center gap-3 rounded-control border-[1.5px] border-line-strong ' +
  '[--edge:var(--line-strong)] bg-panel px-4 py-3 text-[0.9375rem] ' +
  'hover:border-accent hover:bg-panel-2 ' +
  'has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:[--edge:var(--brand)] ' +
  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-fg';

/** Màu lựa chọn sau khi kiểm tra; `!` để thắng kiểu `has-[:checked]`. */
const MARK_ROW: Record<OptionMark, string> = {
  ok: '!border-ok !bg-ok-soft [--edge:var(--ok)]',
  bad: '!border-bad !bg-bad-soft [--edge:var(--bad)]',
};

const CHIP =
  'rounded-control border border-line-strong bg-panel px-3 py-1.5 text-sm text-fg hover:border-accent disabled:opacity-40';

/** Payload công khai của dạng mới (G3); thiếu hoặc sai dạng thì null — dữ liệu cũ vẫn hiển thị được. */
const payload = (q: Question) => (q.payload ?? null) as Record<string, unknown> | null;
const bankOf = (q: Question) =>
  Array.isArray(payload(q)?.bank) ? (payload(q)!.bank as string[]) : null;
const stepsOf = (q: Question) =>
  Array.isArray(payload(q)?.steps) ? (payload(q)!.steps as string[]) : null;
const matchingOf = (q: Question) =>
  Array.isArray(payload(q)?.left) && Array.isArray(payload(q)?.right)
    ? (payload(q) as { left: string[]; right: string[] })
    : null;

function MarkText({ mark }: { mark: OptionMark | undefined }) {
  if (!mark) return null;
  return (
    <span
      className={cn(
        'ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold',
        mark === 'ok' ? 'text-ok' : 'text-bad',
      )}
    >
      <Icon name={mark === 'ok' ? 'check' : 'x'} size={14} strokeWidth={2.75} />
      {mark === 'ok' ? 'Đáp án đúng' : 'Bạn chọn'}
    </span>
  );
}

function LetterChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-md border border-line-strong bg-panel text-xs font-semibold text-fg-muted transition-colors duration-200 group-has-[:checked]/opt:border-fg group-has-[:checked]/opt:bg-fg group-has-[:checked]/opt:text-panel">
      {children}
    </span>
  );
}

export function QuestionCard({
  index,
  question,
  value,
  onChange,
  missing = false,
  marks,
}: {
  /** Bỏ trống thì không đánh số (câu hỏi nhanh chỉ có một câu). */
  index?: number;
  question: Question;
  value: Answer | undefined;
  onChange: (a: Answer) => void;
  /** Bị bỏ trống khi người dùng bấm Nộp bài — đánh dấu ngay tại chỗ. */
  missing?: boolean;
  /** Sau khi kiểm tra: tô lựa chọn đúng/sai (khoá optionId, hoặc 'true'/'false'). */
  marks?: Record<string, OptionMark>;
}) {
  const promptId = `prompt-${question.id}`;
  // ORDERING: thứ tự đang hiện chính là câu trả lời — ghi ngay để kiểm/nộp "như đang thấy" được.
  useEffect(() => {
    const steps = stepsOf(question);
    if (question.type === 'ORDERING' && !value && steps)
      onChange({ type: 'ORDERING', questionId: question.id, order: steps });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ một lần khi câu hiện ra
  }, [question.id]);
  return (
    <Card
      id={`question-${question.id}`}
      // Chừa chỗ cho header dính đỉnh và thanh nộp bài dính đáy — WCAG 2.4.11.
      className={cn('scroll-mb-40 scroll-mt-24', missing && 'border-2 border-fg bg-bad-soft')}
    >
      <div className="flex gap-3">
        {index !== undefined && (
          <span
            aria-hidden
            className="w-5 shrink-0 pt-0.5 font-semibold tabular-nums text-fg-subtle"
          >
            {index}.
          </span>
        )}
        <p id={promptId} className="pt-0.5 font-semibold leading-relaxed text-fg">
          {index !== undefined && <span className="sr-only">Câu {index}. </span>}
          <UserText full>{question.prompt}</UserText>
        </p>
      </div>
      {missing && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-bad">
          <Icon name="alert" size={14} />
          Câu này chưa được trả lời.
        </p>
      )}

      {question.type === 'MULTIPLE_CHOICE' && (
        <div role="radiogroup" aria-labelledby={promptId} className="mt-4 space-y-2">
          {question.options.map((opt) => (
            <label
              key={opt.id}
              className={cn(OPTION_ROW, marks?.[opt.id] && MARK_ROW[marks[opt.id]!])}
            >
              <input
                type="radio"
                name={question.id}
                className="sr-only"
                checked={value?.type === 'MULTIPLE_CHOICE' && value.optionId === opt.id}
                onChange={() =>
                  onChange({ type: 'MULTIPLE_CHOICE', questionId: question.id, optionId: opt.id })
                }
              />
              <LetterChip>{opt.label}</LetterChip>
              <span className="text-fg">
                <UserText full>{opt.content}</UserText>
              </span>
              <MarkText mark={marks?.[opt.id]} />
            </label>
          ))}
        </div>
      )}

      {question.type === 'TRUE_FALSE' && (
        <div role="radiogroup" aria-labelledby={promptId} className="mt-4 grid grid-cols-2 gap-2">
          {[true, false].map((v) => (
            <label
              key={String(v)}
              className={cn(
                OPTION_ROW,
                'justify-center font-semibold',
                marks?.[String(v)] && MARK_ROW[marks[String(v)]!],
              )}
            >
              <input
                type="radio"
                name={question.id}
                className="sr-only"
                checked={value?.type === 'TRUE_FALSE' && value.value === v}
                onChange={() => onChange({ type: 'TRUE_FALSE', questionId: question.id, value: v })}
              />
              <Icon name={v ? 'check' : 'x'} size={16} className="text-fg-subtle" />
              <span className="text-fg">{v ? 'Đúng' : 'Sai'}</span>
              {marks?.[String(v)] && (
                <span className="sr-only">
                  {marks[String(v)] === 'ok' ? ', đáp án đúng' : ', bạn chọn'}
                </span>
              )}
            </label>
          ))}
        </div>
      )}

      {(question.type === 'SHORT_ANSWER' || question.type === 'FILL_BLANK') && (
        <input
          type="text"
          value={value && 'text' in value ? value.text : ''}
          onChange={(e) => {
            const text = e.target.value;
            if (question.type === 'SHORT_ANSWER') {
              onChange({ type: 'SHORT_ANSWER', questionId: question.id, text });
            } else {
              onChange({ type: 'FILL_BLANK', questionId: question.id, text });
            }
          }}
          placeholder="Nhập câu trả lời…"
          aria-labelledby={promptId}
          className="mt-4 h-11 w-full rounded-control border border-line bg-panel px-3.5 text-[0.9375rem] text-fg outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-fg-subtle/80 hover:border-line-strong focus:border-fg focus:shadow-[0_0_0_4px_rgb(94_200_245/0.18)]"
        />
      )}

      {question.type === 'FILL_BLANK' && bankOf(question) && (
        <div aria-label="Ngân hàng từ" className="mt-3 flex flex-wrap gap-2">
          {bankOf(question)!.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={value?.type === 'FILL_BLANK' && value.text === w}
              onClick={() => onChange({ type: 'FILL_BLANK', questionId: question.id, text: w })}
              className={cn(
                CHIP,
                value?.type === 'FILL_BLANK' && value.text === w && 'border-brand bg-brand-soft',
              )}
            >
              {w}
            </button>
          ))}
        </div>
      )}

      {question.type === 'MATCHING' && matchingOf(question) && (
        <div className="mt-4 space-y-2">
          {matchingOf(question)!.left.map((l) => {
            const pairs = value?.type === 'MATCHING' ? value.pairs : [];
            return (
              <label key={l} className="flex flex-wrap items-center gap-3">
                <span className="min-w-32 font-medium text-fg">{l}</span>
                <select
                  className="h-10 flex-1 rounded-control border border-line bg-panel px-3 text-fg"
                  value={pairs.find((p) => p.left === l)?.right ?? ''}
                  onChange={(e) => {
                    const map = new Map(pairs.map((p) => [p.left, p.right]));
                    map.set(l, e.target.value);
                    onChange({
                      type: 'MATCHING',
                      questionId: question.id,
                      pairs: matchingOf(question)!
                        .left.filter((x) => map.get(x))
                        .map((x) => ({ left: x, right: map.get(x)! })),
                    });
                  }}
                >
                  <option value="">— Chọn —</option>
                  {matchingOf(question)!.right.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      )}

      {question.type === 'ORDERING' && stepsOf(question) && (
        <ol className="mt-4 space-y-2">
          {(value?.type === 'ORDERING' ? value.order : stepsOf(question)!).map((step, i, order) => {
            const move = (dir: -1 | 1) => {
              const next = [...order];
              [next[i], next[i + dir]] = [next[i + dir]!, next[i]!];
              onChange({ type: 'ORDERING', questionId: question.id, order: next });
            };
            return (
              <li
                key={step}
                className="flex items-center gap-2 rounded-control border border-line bg-panel px-3 py-2"
              >
                <span className="flex-1 text-fg">{`${i + 1}. ${step}`}</span>
                <button
                  type="button"
                  className={CHIP}
                  disabled={i === 0}
                  aria-label={`Đưa "${step}" lên`}
                  onClick={() => move(-1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={CHIP}
                  disabled={i === order.length - 1}
                  aria-label={`Đưa "${step}" xuống`}
                  onClick={() => move(1)}
                >
                  ↓
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
