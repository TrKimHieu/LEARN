-- Từ bản này đăng nhập bắt buộc email đã xác minh bằng OTP. Tài khoản tạo trước đó (kể cả admin
-- seed với email không có hộp thư thật) được miễn, để không ai bị khoá ngoài sau khi deploy.
UPDATE "User" SET "emailVerifiedAt" = NOW() WHERE "emailVerifiedAt" IS NULL AND "deletedAt" IS NULL;
