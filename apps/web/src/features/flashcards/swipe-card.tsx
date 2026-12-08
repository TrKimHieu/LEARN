'use client';

import { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'motion/react';
import { cn } from '@/components/ui';

/** Kéo quá ngưỡng này (px) hoặc vuốt nhanh thì tính là chọn. */
const SWIPE_PX = 120;
const SWIPE_VELOCITY = 600;

export type SwipeSide = 'left' | 'right';

/**
 * Thẻ ôn: bấm để lật (xoay 3D), vuốt trái = chưa thuộc, phải = thuộc. Khi kéo, rìa màn hình
 * phía đó ánh đỏ/xanh. `fling` từ ngoài (nút, phím) đẩy thẻ bay đi y như vuốt.
 */
export function SwipeCard({
  front,
  back,
  header,
  flipped,
  onFlip,
  onSwipe,
  fling,
  disabled,
}: {
  front: React.ReactNode;
  back: React.ReactNode;
  header?: React.ReactNode;
  flipped: boolean;
  onFlip: () => void;
  onSwipe: (side: SwipeSide) => void;
  /** Đặt từ nút/phím để thẻ bay đi theo hướng đó. */
  fling: SwipeSide | null;
  disabled?: boolean;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-12, 12]);
  const leftGlow = useTransform(x, [-SWIPE_PX, -10], [1, 0]);
  const rightGlow = useTransform(x, [10, SWIPE_PX], [0, 1]);
  const leftLabel = useTransform(x, [-SWIPE_PX, -30], [1, 0]);
  const rightLabel = useTransform(x, [30, SWIPE_PX], [0, 1]);
  const [gone, setGone] = useState(false);
  const dragged = useRef(false);

  function flyOut(side: SwipeSide) {
    if (gone) return;
    setGone(true);
    const to =
      (side === 'left' ? -1 : 1) * (typeof window === 'undefined' ? 800 : window.innerWidth);
    if (reduce) {
      onSwipe(side);
      return;
    }
    void animate(x, to, { duration: 0.25, ease: 'easeIn' }).then(() => onSwipe(side));
  }

  useEffect(() => {
    if (fling) flyOut(fling);
  }, [fling]);

  function onDragEnd(_: unknown, info: PanInfo) {
    const dx = info.offset.x;
    if (dx < -SWIPE_PX || info.velocity.x < -SWIPE_VELOCITY) flyOut('left');
    else if (dx > SWIPE_PX || info.velocity.x > SWIPE_VELOCITY) flyOut('right');
    else void animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 });
  }

  const face =
    'absolute inset-0 flex flex-col overflow-y-auto rounded-card border border-line bg-panel p-6 shadow-raised [backface-visibility:hidden]';

  return (
    <>
      {/* Ánh rìa màn hình: trái đỏ (chưa thuộc), phải xanh (thuộc). */}
      <motion.div
        aria-hidden
        style={{ opacity: leftGlow }}
        className="pointer-events-none fixed inset-y-0 left-0 z-40 w-40 bg-gradient-to-r from-bad/60 to-transparent blur-2xl"
      />
      <motion.div
        aria-hidden
        style={{ opacity: rightGlow }}
        className="pointer-events-none fixed inset-y-0 right-0 z-40 w-40 bg-gradient-to-l from-ok/60 to-transparent blur-2xl"
      />

      <motion.div
        drag={disabled || gone ? false : 'x'}
        dragElastic={0.9}
        dragConstraints={{ left: 0, right: 0 }}
        style={{ x, rotate }}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={onDragEnd}
        className="relative mx-auto h-[22rem] w-full max-w-xl cursor-grab touch-pan-y select-none active:cursor-grabbing [perspective:1200px]"
      >
        <motion.div
          initial={false}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
          className="relative h-full w-full [transform-style:preserve-3d]"
        >
          <button
            type="button"
            aria-label={flipped ? 'Mặt trước' : 'Lật thẻ để xem đáp án'}
            aria-keyshortcuts="Space"
            onClick={() => {
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              onFlip();
            }}
            className={cn(
              face,
              'text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand',
            )}
            tabIndex={flipped ? -1 : 0}
          >
            {header}
            <span className="m-auto whitespace-pre-wrap text-center text-xl font-medium leading-relaxed text-fg">
              {front}
            </span>
            <span className="mt-4 text-center text-xs text-fg-subtle">
              Chạm để lật · vuốt để chấm
            </span>
          </button>
          <button
            type="button"
            aria-label="Lật lại mặt trước"
            tabIndex={flipped ? 0 : -1}
            className={cn(
              face,
              'text-left [transform:rotateY(180deg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand',
            )}
            onClick={() => {
              if (dragged.current) dragged.current = false;
              else onFlip();
            }}
          >
            {header}
            <span className="m-auto w-full whitespace-pre-wrap text-center text-lg leading-relaxed text-fg">
              {back}
            </span>
          </button>
        </motion.div>

        <motion.span
          aria-hidden
          style={{ opacity: leftLabel }}
          className="absolute right-5 top-5 rotate-12 rounded-md border-2 border-bad px-2 py-0.5 text-sm font-bold uppercase text-bad"
        >
          Chưa thuộc
        </motion.span>
        <motion.span
          aria-hidden
          style={{ opacity: rightLabel }}
          className="absolute left-5 top-5 -rotate-12 rounded-md border-2 border-ok px-2 py-0.5 text-sm font-bold uppercase text-ok"
        >
          Thuộc
        </motion.span>
      </motion.div>
    </>
  );
}
