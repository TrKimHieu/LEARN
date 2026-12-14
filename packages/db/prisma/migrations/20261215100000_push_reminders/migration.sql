-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'AI_JOB_FINISHED';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEW_DUE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "timezone" TEXT,
ADD COLUMN     "reviewReminder" BOOLEAN NOT NULL DEFAULT true;
