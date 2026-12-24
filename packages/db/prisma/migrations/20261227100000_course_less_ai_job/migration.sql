-- Tạo thẻ thẳng từ tài liệu: job và thẻ nháp không bắt buộc thuộc khoá học.
ALTER TABLE "AIJob" ALTER COLUMN "courseId" DROP NOT NULL;
ALTER TABLE "FlashcardDraft" ALTER COLUMN "courseId" DROP NOT NULL;
