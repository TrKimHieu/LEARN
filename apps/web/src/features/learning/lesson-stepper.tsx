'use client';

import type { ExerciseRead } from '@learn/contracts';
import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdown } from '@/components/shared/markdown';
import { Button, ButtonLink, Icon, ProgressBar, cn } from '@/components/ui';
import { useQueryParam } from '@/lib/url-state';
import {
  buildSequence,
  clampStep,
  eligibleQuizIds,
  isLastItem,
  splitSteps,
  type SequenceItem,
  stripTitleHeading,
} from './lesson-steps';
import { QuickQuestion } from './quick-question';
import { MobileStepToc, StepToc } from './step-toc';

type Question = ExerciseRead['questions'][number];

export function LessonStepper({
  courseId,
  lessonId,
  lessonTitle,
  contentMd,
  quizQuestions,
  exerciseId,
  practiceId,
  onReachedEnd,
  sources,
  navExtras,
}: {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  contentMd: string;
  quizQuestions: Question[];
  exerciseId: string | null;
  /** Bài tập chưa đạt đầu tiên: nút Luyện tập mở thẳng bài này. */
  practiceId?: string;
  onReachedEnd: () => void;
  sources: React.ReactNode;
  navExtras: React.ReactNode;
}) {
  const steps = useMemo(() => {
    const all = splitSteps(contentMd);
    // Tên bài đã ở đầu trang: bỏ dòng tiêu đề trùng ở đầu bước đầu.
    return all.map((s, i) =>
      i === 0 ? { ...s, markdown: stripTitleHeading(s.markdown, lessonTitle) } : s,
    );
  }, [contentMd, lessonTitle]);
  const sequence = buildSequence(steps.length, eligibleQuizIds(quizQuestions));
  // `?step` dùng replace: Back rời bài học chứ không lùi từng bước (cố ý).
  const [rawStep, setRawStep] = useQueryParam('step');
  const index = clampStep(rawStep, sequence.length);
  const item = sequence[index];
  const last = isLastItem(index, sequence.length);
  const stepMarkdown = item?.kind === 'step' ? steps[item.step]?.markdown : undefined;
  const html = useMemo(
    () => (stepMarkdown === undefined ? '' : renderMarkdown(stepMarkdown).html),
    [stepMarkdown],
  );

  const quizQuestion =
    item?.kind === 'quiz' ? quizQuestions.find((q) => q.id === item.questionId) : undefined;
  const quiz = quizQuestion && exerciseId ? { question: quizQuestion, exerciseId } : null;

  const container = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const shownIndex = useRef(index);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    const el = container.current;
    // Link tới khối Nguồn mang theo hash: cuộn tới đó. Còn lại cuộn tới thanh tiến độ (không về
    // đầu bài, tránh hiện lại phần đầu trên điện thoại).
    const hash = window.location.hash.slice(1);
    const anchor = hash ? document.getElementById(hash) : null;
    (anchor ?? progress.current)?.scrollIntoView({ block: 'start' });
    el?.focus({ preventScroll: true });
  }, [index]);

  const ended = useRef(false);
  useEffect(() => {
    if (last && !ended.current) {
      ended.current = true;
      onReachedEnd();
    }
  }, [last, onReachedEnd]);

  const goTo = (next: number) => setRawStep(next > 0 ? String(next) : '');

  function renderItem(current: SequenceItem) {
    switch (current.kind) {
      case 'step':
        return (
          <div className="lesson-content max-w-[72ch]" dangerouslySetInnerHTML={{ __html: html }} />
        );
      case 'quiz':
        return (
          quiz && (
            <QuickQuestion
              key={quiz.question.id}
              lessonId={lessonId}
              exerciseId={quiz.exerciseId}
              question={quiz.question}
              onDone={() => goTo(index + 1)}
            />
          )
        );
    }
  }

  return (
    <div className="mt-8 gap-10 xl:grid xl:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <div
          ref={progress}
          className={cn('max-w-[72ch] scroll-mt-24', sequence.length < 2 && 'sr-only')}
        >
          <p aria-hidden className="mb-2 text-xs font-medium text-fg-subtle">
            Bước {index + 1} trên {sequence.length}
          </p>
          <ProgressBar
            value={index + 1}
            max={sequence.length}
            label={`Bước ${index + 1} trên ${sequence.length}`}
            size="xs"
          />
          {steps.length > 1 && (
            <MobileStepToc
              steps={steps}
              sequence={sequence}
              current={index}
              lessonTitle={lessonTitle}
              onSelect={goTo}
            />
          )}
        </div>

        <div ref={container} tabIndex={-1} className="mt-8 outline-none">
          {item && renderItem(item)}
        </div>

        {last && sources}

        {/* Điện thoại để thanh điều hướng theo dòng chảy dưới nội dung để không đè chữ và không chồng lên dock; từ `md` (không còn dock) mới dính đáy. */}
        <div className="mt-10 md:sticky md:bottom-4 md:z-10 md:mt-12 md:after:pointer-events-none md:after:absolute md:after:inset-x-0 md:after:top-full md:after:h-4 md:after:bg-app">
          <div className="flex items-center gap-2 rounded-card border border-line bg-panel p-2 shadow-overlay">
            {index > 0 && (
              <Button variant="ghost" size="sm" onClick={() => goTo(index - 1)}>
                <Icon name="arrow-left" size={16} />
                Quay lại
              </Button>
            )}
            <div className="flex min-w-0 flex-1 items-center gap-2">{navExtras}</div>
            <div className="flex shrink-0 items-center">
              {last && (
                <ButtonLink
                  href={`/decks/generate?course=${courseId}&lesson=${lessonId}`}
                  variant="ghost"
                  className="mr-1"
                  aria-label="Tạo thẻ từ bài này"
                >
                  <Icon name="layers" size={17} />
                  <span className="max-sm:sr-only">Tạo thẻ</span>
                </ButtonLink>
              )}
              {last ? (
                <ButtonLink
                  href={`/courses/${courseId}/lessons/${lessonId}/practice${practiceId ? `?exercise=${practiceId}` : ''}`}
                >
                  <Icon name="target" size={17} />
                  Luyện tập ngay
                </ButtonLink>
              ) : quiz ? null : (
                // Câu hỏi nhanh tự dẫn bằng nút "Tiếp" của nó.
                <Button onClick={() => goTo(index + 1)}>
                  Tiếp
                  <Icon name="arrow-right" size={16} />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {steps.length > 1 && (
        <StepToc
          steps={steps}
          sequence={sequence}
          current={index}
          lessonTitle={lessonTitle}
          onSelect={goTo}
        />
      )}
    </div>
  );
}
