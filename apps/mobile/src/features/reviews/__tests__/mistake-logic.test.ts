import { crackedLessons, mistakeSummary } from '../mistake-logic';

const L = (id: string, strength: number | null) => ({ id, title: id, strength });

it('crackedLessons: bài strength < 0,5, yếu nhất trước; bỏ bài chưa học', () => {
  const path = {
    courseId: 'c',
    units: [{ lessons: [L('a', 0.9), L('b', 0.3), L('c', null)] }, { lessons: [L('d', 0.1)] }],
  };
  expect(crackedLessons(path).map((l) => l.id)).toEqual(['d', 'b']);
  expect(crackedLessons(undefined)).toEqual([]);
});

it('mistakeSummary: đếm câu đã luyện và câu đã khép', () => {
  expect(mistakeSummary([{ resolved: true }, { resolved: false }, { resolved: true }])).toBe(
    'Đã luyện 3 câu · xong 2 câu',
  );
  expect(mistakeSummary([])).toBe('Chưa luyện câu nào');
});
