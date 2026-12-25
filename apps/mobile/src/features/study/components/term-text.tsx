import { findTerms, type Concept } from '@learn/contracts';
import { useState } from 'react';
import type { TextProps } from 'react-native';
import { Sheet, Txt } from '@/components/ui';
import { tr } from '@/i18n';

/** Câu chữ có thuật ngữ gạch chân chấm; chạm vào thì mở định nghĩa (spec §4 1.4). */
export function TermText({
  text,
  concepts,
  ...rest
}: { text: string; concepts?: readonly Concept[] } & Omit<
  React.ComponentProps<typeof Txt>,
  'children'
> &
  Pick<TextProps, 'style'>) {
  const [open, setOpen] = useState<Concept | null>(null);
  const hits = concepts?.length ? findTerms(text, concepts) : [];
  if (hits.length === 0) return <Txt {...rest}>{text}</Txt>;
  return (
    <>
      <Txt {...rest}>
        {hits.map((h, i) => (
          <Txt key={h.start} variant={rest.variant}>
            {text.slice(hits[i - 1]?.end ?? 0, h.start)}
            <Txt
              variant={rest.variant}
              accessibilityRole="link"
              accessibilityHint={tr('Xem định nghĩa')}
              onPress={() => setOpen(h.concept)}
              style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted' }}
            >
              {text.slice(h.start, h.end)}
            </Txt>
          </Txt>
        ))}
        {text.slice(hits[hits.length - 1]!.end)}
      </Txt>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.term ?? ''}>
        <Txt>{open?.definition}</Txt>
      </Sheet>
    </>
  );
}
