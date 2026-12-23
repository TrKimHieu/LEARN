import { act, create } from 'react-test-renderer';
import { TermText } from '../components/term-text';

jest.mock('@/components/ui', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    Txt: Text,
    Sheet: (p: { open: boolean; title: string; children: React.ReactNode }) =>
      p.open ? <View testID="sheet">{[p.title, p.children]}</View> : null,
  };
});

const concept = {
  id: 'k',
  term: 'lục lạp',
  definition: 'Bào quan quang hợp.',
  aliases: [],
  unitId: null,
  unitTitle: null,
};
const flat = (n: unknown): string =>
  Array.isArray(n)
    ? n.map(flat).join('')
    : typeof n === 'string'
      ? n
      : flat((n as { children?: unknown } | null)?.children ?? '');

it('giữ nguyên câu chữ; chạm thuật ngữ mở định nghĩa', () => {
  let r!: ReturnType<typeof create>;
  act(() => {
    r = create(<TermText text="Trong lục lạp có gì?" concepts={[concept]} />);
  });
  expect(flat(r.toJSON())).toBe('Trong lục lạp có gì?');
  act(() => r.root.find((n) => n.props.accessibilityRole === 'link').props.onPress());
  expect(flat(r.toJSON())).toContain('Bào quan quang hợp.');
});

it('không có thuật ngữ thì là chữ thường', () => {
  let r!: ReturnType<typeof create>;
  act(() => {
    r = create(<TermText text="Xin chào" />);
  });
  expect(flat(r.toJSON())).toBe('Xin chào');
});
