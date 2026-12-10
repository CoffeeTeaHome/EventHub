import { Controller, HttpCode, HttpStatus, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/schemas';
import type { AuthRequest } from '../common/auth.types';
@ApiTags('attendance')
@Controller('registrations')
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}
  @Post(':id/check-in') @HttpCode(HttpStatus.CREATED) @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.STAFF, UserRole.ORGANIZER)
  checkIn(@Param('id') id: string, @Req() req: AuthRequest) { return this.service.checkIn(id, req.user.id, req.user.role); }
}
