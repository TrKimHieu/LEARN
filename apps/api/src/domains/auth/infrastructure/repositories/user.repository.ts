import { Injectable } from '@nestjs/common';
import { PrismaService, type Db } from '../../../../infra/services';
import { newId } from '@learn/db';

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string, db: Db = this.prisma.client) {
    return db.user.findFirst({ where: { email, deletedAt: null, suspendedAt: null } });
  }

  findById(id: string, db: Db = this.prisma.client) {
    return db.user.findFirst({ where: { id, deletedAt: null, suspendedAt: null } });
  }

  async create(
    input: {
      email: string;
      passwordHash: string;
      displayName: string;
      locale: string;
    },
    db: Db = this.prisma.client,
  ) {
    return db.user.create({ data: { id: newId(), ...input } });
  }

  async update(
    id: string,
    data: {
      displayName?: string;
      locale?: 'vi' | 'en';
      reviewReminder?: boolean;
      avatarImage?: string | null;
    },
    db: Db = this.prisma.client,
  ) {
    return db.user.update({ where: { id }, data });
  }

  async updatePasswordHash(id: string, passwordHash: string, db: Db = this.prisma.client) {
    return db.user.update({ where: { id }, data: { passwordHash } });
  }

  markEmailVerified(id: string, db: Db = this.prisma.client) {
    return db.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
  }

  /**
   * Xoá tài khoản: xoá mềm + ẩn danh. Đổi email để email cũ đăng ký lại được (ràng buộc unique),
   * bỏ hash mật khẩu để không ai đăng nhập lại được bằng tài khoản này.
   */
  softDelete(id: string, db: Db = this.prisma.client) {
    return db.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        email: `deleted-${id}@deleted.invalid`,
        displayName: 'Người dùng đã xoá',
        avatarImage: null,
        passwordHash: '!',
        friendCode: null,
      },
    });
  }
}
