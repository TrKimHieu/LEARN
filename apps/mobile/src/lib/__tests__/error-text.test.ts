import { ApiClientError, errorText } from '../api-client';

it('giữ câu tiếng Việt của máy chủ và của app', () => {
  expect(errorText(new ApiClientError(409, 'CONFLICT', 'Email này đã được đăng ký.'), 'x')).toBe(
    'Email này đã được đăng ký.',
  );
  expect(errorText(new Error('Bluetooth đang tắt.'), 'x')).toBe('Bluetooth đang tắt.');
});

it('lỗi thô tiếng Anh của thư viện: dùng câu dự phòng, không đưa cho người học', () => {
  expect(errorText(new Error('Invalid PDF structure.'), 'Không đọc được tệp này.')).toBe(
    'Không đọc được tệp này.',
  );
  expect(
    errorText(
      new ApiClientError(429, undefined, 'ThrottlerException: Too Many Requests'),
      'Thử lại.',
    ),
  ).toBe('Thử lại.');
});
