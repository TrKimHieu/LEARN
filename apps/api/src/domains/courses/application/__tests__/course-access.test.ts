import { describe, expect, it } from 'vitest';
import {
  readableCourseWhere,
  writableCourseWhere,
} from '../../infrastructure/repositories/course.repository';

describe('course access', () => {
  it('đọc: chủ hoặc thành viên, khoá chưa xoá', () => {
    expect(readableCourseWhere('u1')).toEqual({
      deletedAt: null,
      OR: [{ ownerId: 'u1' }, { members: { some: { userId: 'u1' } } }],
    });
  });

  it('sửa: chỉ chủ, khoá chưa xoá và chưa đóng băng', () => {
    expect(writableCourseWhere('u1')).toEqual({
      deletedAt: null,
      ownerId: 'u1',
      ownerHiddenAt: null,
    });
  });
});
