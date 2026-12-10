import { Controller, Get, HttpCode, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RegistrationsService } from './registrations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/schemas';
import type { AuthRequest } from '../common/auth.types';
@ApiTags('registrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class RegistrationsController {
  constructor(private readonly service: RegistrationsService) {}
  @Post('events/:eventId/register') @HttpCode(HttpStatus.CREATED) @Roles(UserRole.PARTICIPANT)
  @ApiResponse({ status: 201, description: 'Регистрация подтверждена или добавлена в очередь', schema: { example: { registrationId: '655f2a7b9c1234567890abcd', eventId: '655f2a7b9c1234567890abce', status: 'CONFIRMED', queuePosition: null, confirmedCount: 1, capacity: 10, message: 'Регистрация подтверждена' } } })
  @ApiResponse({ status: 409, description: 'Пользователь уже зарегистрирован на это мероприятие', schema: { example: { error: { code: 'CONFLICT', message: 'Вы уже зарегистрированы на это мероприятие' } } } })
  register(@Param('eventId') eventId: string, @Req() req: AuthRequest) { return this.service.register(eventId, req.user.id); }
  @Post('registrations/:id/cancel') @HttpCode(HttpStatus.OK) @Roles(UserRole.PARTICIPANT)
  @ApiResponse({ status: 200, description: 'Регистрация отменена; следующий участник очереди при наличии повышен до CONFIRMED' })
  @ApiResponse({ status: 409, description: 'Регистрация уже отменена или не может быть изменена' })
  cancel(@Param('id') id: string, @Req() req: AuthRequest) { return this.service.cancel(id, req.user.id); }
  @Get('registrations/mine') @Roles(UserRole.PARTICIPANT)
  mine(@Req() req: AuthRequest) { return this.service.mine(req.user.id); }
}
