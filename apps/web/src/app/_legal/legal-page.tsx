import Link from 'next/link';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui';
import { Brand } from '@/features/shell/brand';

export type LegalSection = { title: string; items: string[] };

/** Khung chung cho trang pháp lý công khai (quyền riêng tư, điều khoản). */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <main className="min-h-dvh bg-app px-4 py-8 sm:px-6 sm:py-12">
      <article className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="rounded-md focus-ring">
            <Brand />
          </Link>
          <ButtonLink href="/" variant="ghost" size="sm">
            Về ứng dụng
          </ButtonLink>
        </header>
        <h1 className="mt-8 font-display text-3xl font-bold text-fg">{title}</h1>
        <p className="mt-2 text-sm text-fg-subtle">Cập nhật {updated}</p>
        <p className="mt-6 leading-relaxed text-fg-muted">{intro}</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="font-display text-xl font-semibold text-fg">{s.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-fg-muted">
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </main>
  );
}
