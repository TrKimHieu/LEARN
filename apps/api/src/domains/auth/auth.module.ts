import { Module } from '@nestjs/common';
import { AuthController } from './presentation/auth.controller';
import { AuthService } from './application/auth.service';
import { PrefsService } from './application/prefs.service';
import { UserRepository } from './infrastructure/repositories/user.repository';
import { RefreshTokenRepository } from './infrastructure/repositories/refresh-token.repository';
import { PasswordResetRepository } from './infrastructure/repositories/password-reset.repository';
import { MailService } from '../../infra/mail/mail.service';
import { CreditsModule } from '../credits/credits.module';
import { NotificationsModule } from '../../domains/notifications/notifications.module';

@Module({
  imports: [CreditsModule, NotificationsModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    PrefsService,
    UserRepository,
    RefreshTokenRepository,
    PasswordResetRepository,
    MailService,
  ],
  exports: [AuthService],
})
export class AuthModule {}
