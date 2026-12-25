import type { Direction, Language } from '../languages';

/** Mở app với lựa chọn đã lưu: ngôn ngữ đọc một lần lúc nạp module nên mỗi ca nạp lại từ đầu. */
function open(language?: Language, direction?: Direction) {
  jest.resetModules();
  const { I18nManager } = require('react-native') as typeof import('react-native');
  jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
  const forceRTL = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
  const storage = require('../storage') as typeof import('../storage');
  if (language) storage.saveLanguage(language);
  if (language && direction) storage.saveDirection(language, direction);
  const i18n = require('../index') as typeof import('../index');
  const server = require('../server-text') as typeof import('../server-text');
  require('../direction');
  return { ...i18n, ...server, storage, forceRTL };
}

test('chưa chọn gì thì là tiếng Việt, trái sang phải', () => {
  const app = open();
  expect(app.language).toBe('vi');
  expect(app.tr('Câu {0}', 3)).toBe('Câu 3');
  expect(app.forceRTL).toHaveBeenCalledWith(false);
});

test('ngôn ngữ phải sang trái tự lật giao diện, chọn hướng riêng thì theo lựa chọn', () => {
  expect(open('ar').forceRTL).toHaveBeenCalledWith(true);
  expect(open('ar', 'ltr').forceRTL).toHaveBeenCalledWith(false);
  expect(open('vi', 'rtl').forceRTL).toHaveBeenCalledWith(true);
});

test('hướng nhớ riêng cho từng ngôn ngữ', () => {
  const { storage } = open('he', 'ltr');
  expect(storage.readDirection('he')).toBe('ltr');
  expect(storage.readDirection('ar')).toBe('rtl');
  expect(storage.readDirection('en')).toBe('ltr');
});

test('dạng số ít chỉ dùng khi tham số là 1', () => {
  const { tr } = open('en');
  expect(tr('{0} thẻ', 1)).toBe('1 card');
  expect(tr('{0} thẻ', 5)).toBe('5 cards');
});

test('câu máy chủ có số thay đổi vẫn dịch được, câu lạ thì không', () => {
  const { serverText } = open('en');
  expect(serverText('Email hoặc mật khẩu không đúng.')).toBe('Incorrect email or password.');
  expect(serverText('Chương 2: đã tạo 1/3 bài')).toBe('Chapter 2: 1/3 lessons created');
  expect(serverText('Câu chưa ai dịch.')).toBeUndefined();
  expect(open().serverText('Câu chưa ai dịch.')).toBe('Câu chưa ai dịch.');
});

test('lỗi thô của thư viện không bị nhận nhầm là câu của app', () => {
  const app = open('en');
  expect(app.isOwnText(app.tr('Đã huỷ yêu cầu.'))).toBe(true);
  expect(app.isOwnText('Invalid PDF structure.')).toBe(false);
});
