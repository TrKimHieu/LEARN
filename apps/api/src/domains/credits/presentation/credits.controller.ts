import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { adminAdjustCreditsSchema, createCreditOrderSchema } from '@learn/contracts';
import type { AdminAdjustCreditsInput, CreateCreditOrderInput } from '@learn/contracts';
import { zodBody } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { CreditsService } from '../application/credits.service';

@Controller('api/v1')
export class CreditsController {
  constructor(private readonly credits: CreditsService) {}

  @Get('credits')
  @Auth()
  overview(@CurrentUser() user: UserContext) {
    return this.credits.overview(user.userId);
  }

  @Get('credits/pricing')
  pricing() {
    return this.credits.pricing();
  }

  @Get('credits/transactions')
  @Auth()
  transactions(@CurrentUser() user: UserContext, @Query('cursor') cursor?: string) {
    return this.credits.transactions(user.userId, cursor);
  }

  @Get('credits/orders')
  @Auth()
  orders(@CurrentUser() user: UserContext) {
    return this.credits.listOrders(user.userId);
  }

  @Post('credits/orders')
  @Auth()
  createOrder(
    @CurrentUser() user: UserContext,
    @Body(zodBody(createCreditOrderSchema)) body: CreateCreditOrderInput,
  ) {
    return this.credits.createOrder(user.userId, body.packageCode);
  }

  @Get('credits/orders/:id')
  @Auth()
  order(@CurrentUser() user: UserContext, @Param('id') id: string) {
    return this.credits.getOrder(user.userId, id);
  }

  @Post('credits/orders/:id/demo-pay')
  @Auth()
  payDemo(@CurrentUser() user: UserContext, @Param('id') id: string) {
    return this.credits.payDemo(user.userId, id);
  }

  @Post('webhooks/sepay')
  @HttpCode(200)
  async sepay(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    await this.credits.handleSepay(authorization, body);
    return { success: true };
  }

  @Get('admin/credit-orders')
  @Auth('ADMIN')
  adminOrders(@Query('status') status?: string) {
    return this.credits.adminOrders(status);
  }

  @Post('admin/credit-orders/:id/settle')
  @Auth('ADMIN')
  adminSettle(@CurrentUser() admin: UserContext, @Param('id') id: string) {
    return this.credits.adminSettle(admin.userId, id);
  }

  @Post('admin/users/:id/credits')
  @Auth('ADMIN')
  adminAdjust(
    @CurrentUser() admin: UserContext,
    @Param('id') id: string,
    @Body(zodBody(adminAdjustCreditsSchema)) body: AdminAdjustCreditsInput,
  ) {
    return this.credits.adminAdjust(admin.userId, id, body);
  }
}
