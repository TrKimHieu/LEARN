import { parseCommand } from '../voice-commands';

it.each([
  ['Thuộc', 'GOOD'],
  ['mình nhớ rồi', 'GOOD'],
  ['đúng rồi', 'GOOD'],
  ['Chưa thuộc.', 'AGAIN'],
  ['chưa', 'AGAIN'],
  ['không nhớ', 'AGAIN'],
  ['quên mất', 'AGAIN'],
  ['dừng lại', 'STOP'],
  ['đọc lại đi', 'REPEAT'],
  ['thuộc'.normalize('NFD'), 'GOOD'],
])('%s → %s', (spoken, want) => expect(parseCommand(spoken)).toBe(want));

it('không chắc thì không đoán', () => {
  expect(parseCommand('')).toBeNull();
  expect(parseCommand('thời tiết hôm nay')).toBeNull();
  expect(parseCommand('thuộctính')).toBeNull();
});

test.each([
  ['en', 'No, not yet', 'AGAIN'],
  ['en', 'I knew it', 'GOOD'],
  ['fr', 'Non, pas encore', 'AGAIN'],
  ['fr', 'Oui', 'GOOD'],
  ['ja', 'まだ覚えていない', 'AGAIN'],
  ['ja', 'はい、覚えました', 'GOOD'],
  ['ar', 'لا أعرف', 'AGAIN'],
  ['ar', 'نعم', 'GOOD'],
  ['he', 'לא יודע', 'AGAIN'],
  ['he', 'כן', 'GOOD'],
  ['fa', 'نمی\u200cدانم', 'AGAIN'],
  ['fa', 'بله', 'GOOD'],
  ['fa', 'توقف', 'STOP'],
] as const)('%s: %s → %s', (lang, spoken, want) => expect(parseCommand(spoken, lang)).toBe(want));
