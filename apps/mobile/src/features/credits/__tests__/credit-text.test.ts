import { transactionTitle, vnd } from '../credit-text';

it('định dạng tiền Việt', () => {
  expect(vnd(0)).toBe('0đ');
  expect(vnd(20_000)).toBe('20.000đ');
  expect(vnd(1_250_000)).toBe('1.250.000đ');
});

it('tên dòng sổ cái', () => {
  expect(transactionTitle({ type: 'SPEND', note: 'UNIT' })).toBe('Tạo chương');
  expect(transactionTitle({ type: 'REFUND', note: 'COURSE' })).toBe('Hoàn: Tạo khoá học');
  expect(transactionTitle({ type: 'TOPUP', note: 'LEARN2345ABCD' })).toBe('Nạp credit');
  expect(transactionTitle({ type: 'ADJUST', note: 'WELCOME' })).toBe('Quà tài khoản mới');
  expect(transactionTitle({ type: 'ADJUST', note: 'Đền bù' })).toBe('Điều chỉnh: Đền bù');
});
