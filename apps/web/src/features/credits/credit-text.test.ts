import { expect, it } from 'vitest';
import { transactionTitle, vnd } from './credit-text';

it('định dạng tiền và tên dòng sổ cái', () => {
  expect(vnd(20_000)).toBe('20.000đ');
  expect(transactionTitle({ type: 'REFUND', note: 'COURSE' })).toBe('Hoàn: Tạo khóa học');
  expect(transactionTitle({ type: 'ADJUST', note: 'Đền bù' })).toBe('Điều chỉnh: Đền bù');
});
