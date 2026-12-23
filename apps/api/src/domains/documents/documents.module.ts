import { Module } from '@nestjs/common';
import { DocumentsController } from './presentation/documents.controller';
import { DocumentsService } from './application/documents.service';
import { DocumentRepository } from './infrastructure/repositories/document.repository';
import { CreditsModule } from '../credits/credits.module';
import { CoursesModule } from '../courses/courses.module';

@Module({
  imports: [CreditsModule, CoursesModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentRepository],
  exports: [DocumentsService, DocumentRepository],
})
export class DocumentsModule {}
