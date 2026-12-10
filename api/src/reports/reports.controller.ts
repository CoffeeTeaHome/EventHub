import { Controller, Get, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Readable } from 'node:stream';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IsDateString, IsOptional, Matches } from 'class-validator';
import { Event, UserRole } from '../database/schemas';
import { csvSafeCell } from '../common/domain';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { AuthRequest } from '../common/auth.types';
import { ReportsService } from './reports.service';
class ExportQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01T00:00:00+05:00', format: 'date-time' })
  @IsOptional() @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30T23:59:59+05:00', format: 'date-time' })
  @IsOptional() @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  to?: string;
}
@ApiTags('reports')
@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService, @InjectModel(Event.name) private readonly events: Model<Event>) {}
  @Get('reports/categories') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER, UserRole.STAFF)
  categoryReport(@Req() req: AuthRequest) { return this.reports.categoryReport(req.user.id, req.user.role); }
  @Get('events/:id/report') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER, UserRole.STAFF)
  eventReport(@Param('id') id: string, @Req() req: AuthRequest) { return this.reports.eventReport(id, req.user.id, req.user.role); }
  @Get('reports/export.csv') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  async exportCsv(@Req() req: AuthRequest, @Query() query: ExportQueryDto, @Res() res: Response) {
    const from = query.from ? new Date(query.from) : new Date(Date.now() - 30 * 86400000);
    const to = query.to ? new Date(query.to) : new Date();
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to || to.getTime() - from.getTime() > 90 * 86400000) {
      res.status(400).json({ error: { code: 'BAD_REPORT_PERIOD', message: 'Период должен быть корректным и не превышать 90 дней' } }); return;
    }
    const cursor = this.events.find({ organizerId: req.user.id, startsAt: { $gte: from, $lte: to } }).sort({ startsAt: 1 }).cursor();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventhub-capacity.csv"');
    const generator = async function* () {
      yield '\uFEFF' + ['eventId','title','startsAt','capacity','confirmedCount','fillPercent'].map(csvSafeCell).join(',') + '\r\n';
      try {
        for await (const event of cursor) {
          const fill = event.capacity ? Math.round(event.confirmedCount / event.capacity * 10000) / 100 : 0;
          yield [event._id.toString(), event.title, event.startsAt.toISOString(), event.capacity, event.confirmedCount, fill].map(csvSafeCell).join(',') + '\r\n';
        }
      } finally { await cursor.close(); }
    };
    const stream = Readable.from(generator());
    res.on('close', () => { void cursor.close(); });
    stream.on('error', () => { if (!res.headersSent) res.status(500).end(); else res.destroy(); });
    stream.pipe(res);
  }
}
