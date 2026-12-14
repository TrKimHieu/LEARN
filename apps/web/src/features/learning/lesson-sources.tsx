'use client';

import { UserText } from '@/components/ui/user-text';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import type { LessonSource } from '@learn/contracts';
import { Button, Icon, InlineError, LoadingState, cn } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { useLessonSources } from './learning-api';

export const SOURCES_ANCHOR = 'nguon-tai-lieu';

/**
 * Cảnh báo bài học bám nguồn kém (NFR-AI-02, FR-LESSON-07): dưới 50% thuật ngữ mẫu khớp tài
 * liệu gốc. Không được im lặng, và phải chỉ cách tự kiểm: dẫn thẳng tới khối Nguồn bên dưới.
 */
export function LowConfidenceNotice({
  className,
  sourcesHref = `#${SOURCES_ANCHOR}`,
}: {
  className?: string;
  /** Khối Nguồn có thể nằm ở bước khác: trang truyền link tới bước đó; `null` khi chưa biết bước. */
  sourcesHref?: string | null;
}) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-card border border-warn-line bg-warn-soft px-4 py-3.5 text-sm leading-relaxed text-fg',
        className,
      )}
    >
      <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">Bài này có thể lệch khỏi tài liệu của bạn</p>
        <p className="mt-0.5 text-fg-muted">
          Khi kiểm tra tự động, nhiều thuật ngữ trong bài không tìm thấy trong tài liệu gốc. Hãy đối
          chiếu với{' '}
          {sourcesHref === null ? (
            'đoạn tài liệu nguồn'
          ) : (
            <Link
              href={sourcesHref}
              scroll={false}
              replace
              // Đã ở bước có Nguồn thì URL không đổi bước, nên tự cuộn tới khối Nguồn.
              onClick={() =>
                document.getElementById(SOURCES_ANCHOR)?.scrollIntoView({ block: 'start' })
              }
              className="font-medium text-fg underline underline-offset-2"
            >
              đoạn tài liệu nguồn
            </Link>
          )}{' '}
          trước khi dựa vào nội dung, hoặc sửa lại bài.
        </p>
      </div>
    </div>
  );
}

function pageLabel(s: LessonSource): string | null {
  if (s.pageFrom === null) return null;
  if (s.pageTo === null || s.pageTo === s.pageFrom) return `trang ${s.pageFrom}`;
  return `trang ${s.pageFrom} đến ${s.pageTo}`;
}

/**
 * Đoạn tài liệu gốc mà bài học dựa vào (FR-LESSON-12). Thu gọn mặc định và chỉ tải khi mở:
 * phần lớn người học không cần, và nội dung có thể dài.
 */
export function LessonSources({
  courseId,
  lessonId,
  sourceChunkIds,
  defaultOpen = false,
  className = 'mt-12',
}: {
  courseId: string;
  lessonId: string;
  /** Thứ tự nguồn của bài: `[n]` trong nội dung trỏ tới `#nguon-n`. */
  sourceChunkIds: string[];
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const sources = useLessonSources(courseId, lessonId, open);
  const list = sources.data?.sources ?? [];
  const numberOf = (chunkId: string) => sourceChunkIds.indexOf(chunkId) + 1;

  // Bấm `[n]` trong bài: mở khối nguồn rồi cuộn tới đoạn n khi đã tải xong.
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    const onHash = () => {
      if (/^#nguon-\d+$/.test(window.location.hash)) {
        setOpen(true);
        setTarget(window.location.hash.slice(1));
      }
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (target && list.length > 0)
      document.getElementById(target)?.scrollIntoView({ block: 'center' });
  }, [target, list.length]);

  return (
    <section
      id={SOURCES_ANCHOR}
      aria-labelledby={`${panelId}-title`}
      className={cn(className, 'scroll-mt-24')}
    >
      <div className="flex items-center justify-between gap-4 border-t border-line pt-6">
        <div className="min-w-0">
          <h2 id={`${panelId}-title`} className="text-base font-semibold text-fg">
            Nguồn trong tài liệu
          </h2>
          <p className="mt-0.5 text-sm text-fg-subtle">
            Những đoạn tài liệu gốc mà bài học này được soạn từ đó.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Thu gọn' : 'Xem nguồn'}
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} />
        </Button>
      </div>

      <div id={panelId} hidden={!open} className="mt-5">
        {open && sources.isLoading && (
          <LoadingState rows={2} variant="list" label="Đang tải đoạn tài liệu nguồn" />
        )}
        {open && sources.isError && (
          <InlineError>
            {errorText(sources.error, 'Không tải được tài liệu nguồn, vui lòng thử lại.')}
          </InlineError>
        )}
        {open && sources.data && list.length === 0 && (
          // Có thể xảy ra thật: tài liệu nguồn đã bị xóa khỏi khoá học sau khi sinh bài.
          <p className="rounded-control border border-dashed border-line px-4 py-3 text-sm text-fg-subtle">
            Không còn đoạn nguồn nào. Tài liệu gốc có thể đã bị xóa khỏi khóa học.
          </p>
        )}
        {list.length > 0 && (
          <ol className="space-y-4">
            {[...list]
              .sort((a, b) => numberOf(a.chunkId) - numberOf(b.chunkId))
              .map((s) => {
                const page = pageLabel(s);
                return (
                  <li
                    key={s.chunkId}
                    id={numberOf(s.chunkId) > 0 ? `nguon-${numberOf(s.chunkId)}` : undefined}
                    className="scroll-mt-24 rounded-card border border-line bg-panel p-4 target:border-primary"
                  >
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
                      {numberOf(s.chunkId) > 0 && (
                        <span className="font-semibold text-fg">[{numberOf(s.chunkId)}]</span>
                      )}
                      <Icon name="file" size={14} className="shrink-0" />
                      <span className="min-w-0 truncate font-medium text-fg">
                        <UserText>{s.filename}</UserText>
                      </span>
                      {page && <span>· {page}</span>}
                    </p>
                    {s.headingPath && (
                      <p className="mt-1 text-xs font-medium text-fg-muted">{s.headingPath}</p>
                    )}
                    <blockquote className="mt-3 whitespace-pre-line border-l-2 border-line-strong pl-3 text-sm leading-relaxed text-fg-muted">
                      {/* Dấu `#` là của bộ trích xuất (heading PDF/DOCX quy về Markdown), không
                        phải chữ trong tài liệu; tiêu đề mục đã hiện ở dòng trên. */}
                      {s.excerpt.replace(/^#{1,6}\s+/gm, '')}
                    </blockquote>
                  </li>
                );
              })}
          </ol>
        )}
      </div>
    </section>
  );
}
