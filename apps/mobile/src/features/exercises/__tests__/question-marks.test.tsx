import { act, create } from 'react-test-renderer';
import { questionTypeOf } from '../question-types/registry';

jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

/** Nhãn đọc màn hình của các ô đã được tô sau khi chấm sai. */
function marked(question: object, value: object, correctAnswer: object) {
  const { Input } = questionTypeOf((question as { type: never }).type);
  let tree!: ReturnType<typeof create>;
  act(() => {
    tree = create(
      <Input
        index={1}
        question={question as never}
        value={value as never}
        onChange={jest.fn()}
        verdict={{ isCorrect: false, correctAnswer }}
      />,
    );
  });
  const labels = tree.root
    .findAll((n) => n.props.role === 'radio' && typeof n.props.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel as string);
  return [...new Set(labels)].filter((l) => /đáp án đúng|chọn sai/.test(l));
}

it('trắc nghiệm: ô chọn sai và đáp án đúng đều được chỉ ra', () => {
  const options = [
    { id: 'a', label: 'A', content: 'Một' },
    { id: 'b', label: 'B', content: 'Hai' },
    { id: 'c', label: 'C', content: 'Ba' },
  ];
  expect(
    marked(
      { id: 'q', type: 'MULTIPLE_CHOICE', prompt: 'P', options },
      { type: 'MULTIPLE_CHOICE', questionId: 'q', optionId: 'a' },
      { optionId: 'b' },
    ),
  ).toEqual(['A. Một, bạn chọn sai', 'B. Hai, đáp án đúng']);
});

it('đúng/sai: tô cả hai ô', () => {
  expect(
    marked(
      { id: 'q', type: 'TRUE_FALSE', prompt: 'P', options: [] },
      { type: 'TRUE_FALSE', questionId: 'q', value: true },
      { value: false },
    ),
  ).toEqual(['Đúng, bạn chọn sai', 'Sai, đáp án đúng']);
});

it('nối cặp: cặp nối đúng vẫn xanh, cặp sai chỉ ra vế đúng', () => {
  expect(
    marked(
      {
        id: 'q',
        type: 'MATCHING',
        prompt: 'P',
        options: [],
        payload: { left: ['1', '2', '3'], right: ['x', 'y', 'z'] },
      },
      {
        type: 'MATCHING',
        questionId: 'q',
        pairs: [
          { left: '1', right: 'x' },
          { left: '2', right: 'z' },
        ],
      },
      {
        pairs: [
          { left: '1', right: 'x' },
          { left: '2', right: 'y' },
          { left: '3', right: 'z' },
        ],
      },
    ),
  ).toEqual([
    '1 nối với x, đáp án đúng',
    '2 nối với y, đáp án đúng',
    '2 nối với z, bạn chọn sai',
    '3 nối với z, đáp án đúng',
  ]);
});
