-- Ân hạn 60 giây cho refresh token vừa xoay vòng (phản hồi refresh bị mất do rớt mạng).
ALTER TABLE "RefreshToken" ADD COLUMN "replacedAt" TIMESTAMP(3);
