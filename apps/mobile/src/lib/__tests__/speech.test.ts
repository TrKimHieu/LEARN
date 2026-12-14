import { langOf, toSpeakable } from '../speech';

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));

it('đọc to chỉ phần chữ của Markdown', () => {
  expect(
    toSpeakable(
      '## Ý chính\n- **Quang hợp** cần [ánh sáng](https://x) [2].\n```js\ncode()\n```\n> Ghi nhớ',
    ),
  ).toBe('Ý chính Quang hợp cần ánh sáng . Ghi nhớ');
});

it('chọn giọng theo dấu tiếng Việt', () => {
  expect(langOf('Quang hợp cần ánh sáng')).toBe('vi-VN');
  expect(langOf('Photosynthesis needs light')).toBe('en-US');
});
