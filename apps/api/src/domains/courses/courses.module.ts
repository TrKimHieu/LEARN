import { Module } from '@nestjs/common';
import { CoursesController } from './presentation/courses.controller';
import { CoursesService } from './application/courses.service';
import { CourseRepository } from './infrastructure/repositories/course.repository';
import { CreditsModule } from '../credits/credits.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SharingController } from './presentation/sharing.controller';
import { SharingService } from './application/sharing.service';
import { ContentFilterService } from '../../infra/moderation/content-filter.service';

@Module({
  imports: [CreditsModule, NotificationsModule],
  controllers: [CoursesController, SharingController],
  providers: [CoursesService, CourseRepository, SharingService, ContentFilterService],
  exports: [CoursesService, CourseRepository],
})
export class CoursesModule {}
