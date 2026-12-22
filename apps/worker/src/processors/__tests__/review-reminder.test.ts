import { describe, expect, it } from 'vitest';
import { localClock, pickReminders, type ReminderFacts } from '../review-reminder.processor';

// 12:00 UTC = 19:00 ở Việt Nam (UTC+7), 21:00 ở Tokyo.
const NOW = new Date('2026-12-14T12:00:00Z');
const facts = (f: Partial<ReminderFacts> = {}): ReminderFacts => ({
  dueCount: new Map([['u', 3]]),
  reviewedAt: new Map(),
  sentDays: new Map(),
  ...f,
});

describe('localClock', () => {
  it('đổi giờ và ngày theo múi giờ; múi giờ hỏng/thiếu dùng Asia/Ho_Chi_Minh', () => {
    expect(localClock(NOW, 'Asia/Tokyo')).toEqual({ hour: 21, day: '2026-12-14' });
    expect(localClock(NOW, 'America/Los_Angeles')).toEqual({ hour: 4, day: '2026-12-14' });
    expect(localClock(NOW, null)).toEqual({ hour: 19, day: '2026-12-14' });
    expect(localClock(NOW, 'Not/AZone')).toEqual({ hour: 19, day: '2026-12-14' });
  });
});

describe('pickReminders', () => {
  it('nhắc user đang 19h, có thẻ đến hạn, chưa ôn, chưa được nhắc', () => {
    expect(pickReminders(NOW, [{ id: 'u', timezone: 'Asia/Ho_Chi_Minh' }], facts())).toEqual([
      { userId: 'u', payload: { day: '2026-12-14', dueCount: 3 } },
    ]);
  });

  it('bỏ qua user không ở 19h địa phương', () => {
    expect(pickReminders(NOW, [{ id: 'u', timezone: 'Asia/Tokyo' }], facts())).toEqual([]);
  });

  it('theo giờ người dùng chọn', () => {
    const user = { id: 'u', timezone: 'Asia/Tokyo' };
    expect(pickReminders(NOW, [{ ...user, hour: 21 }], facts())).toHaveLength(1);
    expect(pickReminders(NOW, [{ ...user, hour: 19 }], facts())).toEqual([]);
  });

  it('bỏ qua khi không có thẻ đến hạn', () => {
    const f = facts({ dueCount: new Map() });
    expect(pickReminders(NOW, [{ id: 'u', timezone: null }], f)).toEqual([]);
  });

  it('đã ôn hôm nay (địa phương) thì không nhắc; ôn hôm qua vẫn nhắc', () => {
    const user = [{ id: 'u', timezone: 'Asia/Ho_Chi_Minh' }];
    // 01:00 UTC 14/12 = 08:00 ngày 14 ở VN → đã ôn hôm nay.
    const today = facts({ reviewedAt: new Map([['u', [new Date('2026-12-14T01:00:00Z')]]]) });
    expect(pickReminders(NOW, user, today)).toEqual([]);
    // 16:30 UTC 13/12 = 23:30 ngày 13 ở VN → hôm qua.
    const yesterday = facts({ reviewedAt: new Map([['u', [new Date('2026-12-13T16:30:00Z')]]]) });
    expect(pickReminders(NOW, user, yesterday)).toHaveLength(1);
  });

  it('chống gửi trùng: đã nhắc ngày hôm nay thì thôi', () => {
    const f = facts({ sentDays: new Map([['u', ['2026-12-14']]]) });
    expect(pickReminders(NOW, [{ id: 'u', timezone: null }], f)).toEqual([]);
    const old = facts({ sentDays: new Map([['u', ['2026-12-13']]]) });
    expect(pickReminders(NOW, [{ id: 'u', timezone: null }], old)).toHaveLength(1);
  });
});
