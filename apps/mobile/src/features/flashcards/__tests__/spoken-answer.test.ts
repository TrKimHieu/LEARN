import { verdictText } from '../spoken-answer-text';

describe('verdictText', () => {
  it('nói rõ từng mức, kèm đáp án khi chưa khớp hẳn', () => {
    expect(verdictText('match', 'Quang hợp')).toBe('Khớp đáp án');
    expect(verdictText('close', 'Quang hợp')).toBe('Gần đúng. Đáp án: Quang hợp');
    expect(verdictText('miss', 'Quang hợp')).toBe('Chưa khớp. Đáp án: Quang hợp');
  });
});
