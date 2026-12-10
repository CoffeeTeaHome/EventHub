import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsQueryDto } from './dto/events-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/schemas';
import type { AuthRequest } from '../common/auth.types';
@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly service: EventsService) {}
  @Get() list(@Query() query: EventsQueryDto) { return this.service.list(query); }
  @Get('mine') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  myEvents(@Req() req: AuthRequest) { return this.service.myEvents(req.user.id); }
  @Get(':id') get(@Param('id') id: string) { return this.service.getPublic(id); }
  @Get(':id/registrations') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  registrations(@Param('id') id: string, @Req() req: AuthRequest) { return this.service.organizerRegistrations(id, req.user.id); }
  @Post() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  create(@Body() dto: CreateEventDto, @Req() req: AuthRequest) { return this.service.create(dto, req.user.id); }
  @Patch(':id') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  update(@Param('id') id: string, @Body() dto: UpdateEventDto, @Req() req: AuthRequest) { return this.service.update(id, req.user.id, dto); }
  @Post(':id/publish') @HttpCode(HttpStatus.OK) @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  publish(@Param('id') id: string, @Req() req: AuthRequest) { return this.service.publish(id, req.user.id); }
}
