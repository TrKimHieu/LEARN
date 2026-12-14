import { Module } from '@nestjs/common';
import { S3Service } from './common/s3';
import { RedisPublisher } from './common/redis';
import { DocumentExtractProcessor } from './processors/document-extract.processor';
import { LessonGenerateProcessor } from './processors/lesson-generate.processor';
import { FlashcardGenerateProcessor } from './processors/flashcard-generate.processor';
import { NotificationPushProcessor } from './processors/notification-push.processor';
import { ReviewReminderProcessor } from './processors/review-reminder.processor';

@Module({
  providers: [
    S3Service,
    RedisPublisher,
    DocumentExtractProcessor,
    LessonGenerateProcessor,
    FlashcardGenerateProcessor,
    NotificationPushProcessor,
    ReviewReminderProcessor,
  ],
})
export class WorkerModule {}
