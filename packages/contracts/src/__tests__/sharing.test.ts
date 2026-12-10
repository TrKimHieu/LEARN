import { describe, expect, it } from 'vitest';
import {
  addCourseMembersSchema,
  markNotificationsReadSchema,
  registerPushTokenSchema,
  shareTokenParamSchema,
} from '../index';

describe('sharing contracts', () => {
  it('token chia sẻ: base64url 22 ký tự hợp lệ, chặn ký tự đường dẫn', () => {
    expect(shareTokenParamSchema.safeParse('AbCdEfGhIjKlMnOpQrStUv').success).toBe(true);
    expect(shareTokenParamSchema.safeParse('../x').success).toBe(false);
    expect(shareTokenParamSchema.safeParse('a%2Fbcdefghijklmnopqrstu').success).toBe(false);
  });

  it('push token phải là Expo token', () => {
    expect(registerPushTokenSchema.safeParse({ token: 'abc', platform: 'android' }).success).toBe(
      false,
    );
    expect(
      registerPushTokenSchema.safeParse({ token: 'ExponentPushToken[xyz]', platform: 'android' })
        .success,
    ).toBe(true);
  });

  it('thêm thành viên cần ít nhất một người', () => {
    expect(addCourseMembersSchema.safeParse({ userIds: [] }).success).toBe(false);
  });

  it('đánh dấu đã đọc: theo id hoặc tất cả', () => {
    expect(markNotificationsReadSchema.safeParse({ all: true }).success).toBe(true);
    expect(markNotificationsReadSchema.safeParse({ ids: [] }).success).toBe(true);
    expect(markNotificationsReadSchema.safeParse({}).success).toBe(false);
  });
});
