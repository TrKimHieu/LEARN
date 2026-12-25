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
