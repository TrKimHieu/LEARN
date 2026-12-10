import { describe, expect, it } from 'vitest';
import { courseRole } from './course-permissions';

describe('courseRole', () => {
  it('chủ khoá thường sửa được', () => {
    expect(courseRole({ access: 'OWNER', ownerHidden: false })).toEqual({
      canEdit: true,
      isViewer: false,
      hidden: false,
    });
  });
  it('chủ khoá đã đóng băng không sửa được', () => {
    expect(courseRole({ access: 'OWNER', ownerHidden: true })).toMatchObject({
      canEdit: false,
      hidden: true,
    });
  });
  it('người được chia sẻ chỉ học', () => {
    expect(courseRole({ access: 'VIEWER', ownerHidden: false })).toEqual({
      canEdit: false,
      isViewer: true,
      hidden: false,
    });
  });
});
