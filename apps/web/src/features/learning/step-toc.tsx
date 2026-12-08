'use client';

import { UserText } from '@/components/ui/user-text';
import { Icon, cn } from '@/components/ui';
import { useState } from 'react';
import type { LessonStep, SequenceItem } from './lesson-steps';

/** Mục lục chỉ cho Website: mỗi bước một mục, bấm thì nhảy tới bước đó. */
export function StepToc({
  steps,
  sequence,
  current,
  lessonTitle,
  onSelect,
}: {
  steps: LessonStep[];
  sequence: SequenceItem[];
  current: number;
  lessonTitle: string;
  onSelect: (index: number) => void;
}) {
  return (
    <nav className="hidden xl:block" aria-label="Mục lục">
      <div className="sticky top-24">
        <p className="mb-3 text-xs font-medium text-fg-subtle">Trong bài này</p>
        <ul className="space-y-0.5 border-l border-line text-sm">
          {steps.map((step, stepIndex) => {
            const index = sequence.findIndex((s) => s.kind === 'step' && s.step === stepIndex);
            const active = index === current;
            return (
              <li key={stepIndex}>
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    '-ml-px line-clamp-2 w-full border-l-2 py-1.5 pl-3 pr-2 text-left leading-snug transition-colors duration-200 focus-ring-tight',
                    active
                      ? 'border-fg font-semibold text-fg'
                      : 'border-transparent text-fg-subtle hover:border-line-strong hover:text-fg',
                  )}
                >
                  <UserText>{step.title ?? lessonTitle}</UserText>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** Mục lục thu gọn cho màn dưới `xl` (điện thoại / máy tính bảng), tự đóng sau khi chọn bước. */
export function MobileStepToc({
  steps,
  sequence,
  current,
  lessonTitle,
  onSelect,
}: {
  steps: LessonStep[];
  sequence: SequenceItem[];
  current: number;
  lessonTitle: string;
  onSelect: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 xl:hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line bg-panel px-3 text-xs font-semibold text-fg-muted transition-colors hover:bg-muted hover:text-fg focus-ring"
      >
        <Icon name="layers" size={15} />
        Trong bài này ({steps.length} phần)
        <Icon
          name="chevron-down"
          size={14}
          className={cn('text-fg-subtle transition-transform duration-150', open && 'rotate-180')}
        />
      </button>
      {open && (
        <ul className="mt-2 space-y-0.5 rounded-card border border-line bg-panel p-1.5 text-sm shadow-raised">
          {steps.map((step, stepIndex) => {
            const index = sequence.findIndex((s) => s.kind === 'step' && s.step === stepIndex);
            const active = index === current;
            return (
              <li key={stepIndex}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSelect(index);
                  }}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'flex min-h-11 w-full items-center rounded-md px-3 py-2 text-left leading-snug transition-colors focus-ring-tight',
                    active
                      ? 'bg-brand-soft font-semibold text-fg'
                      : 'text-fg-muted hover:bg-muted hover:text-fg',
                  )}
                >
                  <span className="line-clamp-2">
                    <UserText>{step.title ?? lessonTitle}</UserText>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
