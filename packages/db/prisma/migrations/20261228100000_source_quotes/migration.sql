-- Câu trích nguyên văn chứng minh đáp án/thẻ. Dữ liệu cũ để trống.
ALTER TABLE "Question" ADD COLUMN "sourceQuote" TEXT;
ALTER TABLE "Flashcard" ADD COLUMN "sourceQuote" TEXT;
ALTER TABLE "FlashcardDraft" ADD COLUMN "sourceQuote" TEXT;
