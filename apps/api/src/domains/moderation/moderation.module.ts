import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ModerationService } from './application/moderation.service';
import { ModerationController } from './presentation/moderation.controller';

/** Báo cáo vi phạm, chặn người dùng, xử lý của admin. */
@Module({
  imports: [NotificationsModule],
  controllers: [ModerationController],
  providers: [ModerationService],
})
export class ModerationModule {}
