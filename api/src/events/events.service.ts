import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Event, EventStatus, Category, Registration, Waitlist, WaitlistStatus, Attendance } from '../database/schemas';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsQueryDto } from './dto/events-query.dto';
import { CacheService } from '../common/cache.service';
import { EventsGateway } from '../realtime/events.gateway';

@Injectable()
export class EventsService {
  constructor(
    @InjectModel(Event.name) private readonly events: Model<Event>,
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(Registration.name) private readonly registrations: Model<Registration>,
    @InjectModel(Waitlist.name) private readonly waitlist: Model<Waitlist>,
    @InjectModel(Attendance.name) private readonly attendance: Model<Attendance>,
    private readonly cache: CacheService,
    private readonly gateway: EventsGateway,
  ) {}
  private validateDates(start: Date, end: Date) {
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new BadRequestException('Дата окончания должна быть позднее даты начала');
  }
  async list(query: EventsQueryDto) {
    const page = query.page ?? 1; const limit = query.limit ?? 20;
    const cacheKey = `events:${JSON.stringify({ page, limit, categoryId: query.categoryId ?? '', search: query.search ?? '' })}`;
    const cached = this.cache.get<{
        items: unknown[];
        page: number;
        limit: number;
        total: number;
    }>(cacheKey);

    if (cached) return cached;
    const filter: Record<string, any> = { status: EventStatus.PUBLISHED };
    if (query.categoryId) {
      if (!Types.ObjectId.isValid(query.categoryId)) throw new BadRequestException('Некорректная категория');
      filter.categoryId = new Types.ObjectId(query.categoryId);
    }
    if (query.search?.trim()) filter.title = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [items, total] = await Promise.all([
      this.events.find(filter).populate('categoryId', 'name').populate('organizerId', 'displayName').sort({ startsAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      this.events.countDocuments(filter),
    ]);
    const result = { items, page, limit, total };
    this.cache.set(cacheKey, result, 30_000); return result;
  }
  async myEvents(organizerId: string) { return this.events.find({ organizerId }).populate('categoryId', 'name').sort({ startsAt: 1 }).lean(); }
  async getPublic(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Мероприятие не найдено');
    const event = await this.events.findOne({ _id: id, status: EventStatus.PUBLISHED }).populate('categoryId', 'name').populate('organizerId', 'displayName').lean();
    if (!event) throw new NotFoundException('Мероприятие не найдено'); return event;
  }
  async create(dto: CreateEventDto, organizerId: string) {
    const start = new Date(dto.startsAt); const end = new Date(dto.endsAt); this.validateDates(start, end);
    const category = await this.categories.exists({ _id: dto.categoryId, active: true }); if (!category) throw new BadRequestException('Категория не найдена или архивирована');
    return this.events.create({ organizerId: new Types.ObjectId(organizerId), categoryId: new Types.ObjectId(dto.categoryId), title: dto.title.trim(), description: dto.description, startsAt: start, endsAt: end, capacity: dto.capacity, confirmedCount: 0, guardVersion: 0, version: 0, status: EventStatus.DRAFT, parameters: { displayTimeZone: 'Asia/Almaty' } });
  }
  async update(id: string, organizerId: string, dto: UpdateEventDto) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Мероприятие не найдено');
    const current = await this.events.findOne({ _id: id, organizerId }); if (!current) throw new NotFoundException('Мероприятие не найдено');
    if (current.version !== dto.version) throw new ConflictException('Мероприятие уже изменено. Обновите данные');
    const changes: Record<string, any> = {};
    if (dto.categoryId !== undefined) { const cat = await this.categories.exists({ _id: dto.categoryId, active: true }); if (!cat) throw new BadRequestException('Категория недоступна'); changes.categoryId = new Types.ObjectId(dto.categoryId); }
    if (dto.title !== undefined) changes.title = dto.title.trim(); if (dto.description !== undefined) changes.description = dto.description;
    if (dto.capacity !== undefined) { if (dto.capacity < current.confirmedCount) throw new ConflictException('Вместимость меньше числа подтвержденных регистраций'); changes.capacity = dto.capacity; }
    if (dto.startsAt !== undefined) changes.startsAt = new Date(dto.startsAt); if (dto.endsAt !== undefined) changes.endsAt = new Date(dto.endsAt);
    if (!Object.keys(changes).length) throw new BadRequestException('Нет данных для изменения');
    this.validateDates((changes.startsAt ?? current.startsAt) as Date, (changes.endsAt ?? current.endsAt) as Date);
    const updated = await this.events.findOneAndUpdate({ _id: id, organizerId, version: dto.version }, { $set: changes, $inc: { version: 1, guardVersion: 1 } }, { new: true, runValidators: true });
    if (!updated) throw new ConflictException('Данные изменились. Обновите страницу');
    this.cache.clearPrefix('events:'); this.gateway.notifyEvent(id, { eventId: id, changed: 'updated' }); return updated;
  }
  async publish(id: string, organizerId: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Мероприятие не найдено');
    const event = await this.events.findOne({ _id: id, organizerId }); if (!event) throw new NotFoundException('Мероприятие не найдено');
    if (event.status !== EventStatus.DRAFT) throw new ConflictException('Мероприятие уже опубликовано');
    this.validateDates(event.startsAt, event.endsAt);
    const category = await this.categories.exists({ _id: event.categoryId, active: true }); if (!category) throw new ConflictException('Категория недоступна');
    const updated = await this.events.findOneAndUpdate({ _id: id, organizerId, status: EventStatus.DRAFT, version: event.version }, { $set: { status: EventStatus.PUBLISHED, publishedAt: new Date() }, $inc: { version: 1, guardVersion: 1 } }, { new: true });
    if (!updated) throw new ConflictException('Мероприятие изменено. Обновите данные');
    this.cache.clearPrefix('events:'); this.gateway.notifyEvent(id, { eventId: id, changed: 'published' }); return updated;
  }
  async organizerRegistrations(eventId: string, organizerId: string) {
    if (!Types.ObjectId.isValid(eventId)) throw new NotFoundException('Мероприятие не найдено');
    const event = await this.events.findOne({ _id: eventId, organizerId }).lean(); if (!event) throw new NotFoundException('Мероприятие не найдено');
    const [registrations, queue, attendanceRows] = await Promise.all([
      this.registrations.find({ eventId }).populate('userId', 'displayName email').sort({ registeredAt: 1 }).lean(),
      this.waitlist.find({ eventId, status: WaitlistStatus.WAITING }).populate('userId', 'displayName email').sort({ joinedAt: 1, _id: 1 }).lean(),
      this.attendance.find({ eventId }).select('registrationId checkedInAt').lean(),
    ]);
    const checkedIn = new Map(attendanceRows.map((row) => [row.registrationId.toString(), row.checkedInAt]));
    const withAttendance = registrations.map((registration) => ({
      ...registration,
      checkedInAt: checkedIn.get(registration._id.toString()) ?? null,
    }));
    return { eventId, registrations: withAttendance, queue };
  }
}
