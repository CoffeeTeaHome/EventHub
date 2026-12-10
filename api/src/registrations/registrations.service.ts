import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { Event, EventStatus, HistoryAction, Registration, RegistrationHistory, RegistrationStatus, Waitlist, WaitlistStatus } from '../database/schemas';
import type { RegistrationDocument } from '../database/schemas';
import { EventsGateway } from '../realtime/events.gateway';
import { CacheService } from '../common/cache.service';

@Injectable()
export class RegistrationsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Event.name) private readonly events: Model<Event>,
    @InjectModel(Registration.name) private readonly registrations: Model<Registration>,
    @InjectModel(Waitlist.name) private readonly waitlist: Model<Waitlist>,
    @InjectModel(RegistrationHistory.name) private readonly history: Model<RegistrationHistory>,
    private readonly gateway: EventsGateway,
    private readonly cache: CacheService,
  ) {}
  private duplicate(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000; }

  async register(eventId: string, userId: string) {
    if (!Types.ObjectId.isValid(eventId)) throw new NotFoundException('Мероприятие не найдено');
    const eventObjectId = new Types.ObjectId(eventId); const userObjectId = new Types.ObjectId(userId);
    try {
      const result = await this.connection.transaction(async (session) => {
        const event = await this.events.findOneAndUpdate({ _id: eventObjectId, status: EventStatus.PUBLISHED }, { $inc: { guardVersion: 1 } }, { new: true, session });
        if (!event) throw new NotFoundException('Опубликованное мероприятие не найдено');
        const existing = await this.registrations.findOne({ eventId: eventObjectId, userId: userObjectId, active: true }).session(session);
        if (existing) throw new ConflictException('Вы уже зарегистрированы на это мероприятие');
        const hasPlace = event.confirmedCount < event.capacity;
        const status = hasPlace ? RegistrationStatus.CONFIRMED : RegistrationStatus.WAITLISTED;
        const [registration] = await this.registrations.create([{ eventId: eventObjectId, userId: userObjectId, status, active: true, registeredAt: new Date(), cancelledAt: null, version: 0 }], { session });
        let queuePosition: number | null = null;
        if (hasPlace) {
          const updated = await this.events.updateOne({ _id: eventObjectId, guardVersion: event.guardVersion, confirmedCount: event.confirmedCount }, { $inc: { confirmedCount: 1 } }, { session });
          if (updated.matchedCount !== 1) throw new ConflictException('Не удалось занять свободное место');
        } else {
          await this.waitlist.create([{ eventId: eventObjectId, registrationId: registration._id, userId: userObjectId, joinedAt: new Date(), status: WaitlistStatus.WAITING }], { session });
          queuePosition = await this.waitlist.countDocuments({ eventId: eventObjectId, status: WaitlistStatus.WAITING }).session(session);
        }
        await this.history.create([{ registrationId: registration._id, eventId: eventObjectId, userId: userObjectId, actorId: userObjectId, action: hasPlace ? HistoryAction.CONFIRMED : HistoryAction.WAITLISTED, previousStatus: null, nextStatus: status }], { session });
        return { registrationId: registration._id.toString(), eventId, organizerId: event.organizerId.toString(), status, queuePosition, confirmedCount: hasPlace ? event.confirmedCount + 1 : event.confirmedCount, capacity: event.capacity };
      }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
      this.cache.clearPrefix('events:');
      const { organizerId, ...publicResult } = result;
      this.gateway.notifyRegistration(eventId, userId, organizerId, { ...publicResult, userId, status: result.status, changed: 'registered' });
      return { ...publicResult, message: result.status === RegistrationStatus.CONFIRMED ? 'Регистрация подтверждена' : `Вы добавлены в очередь. Номер: ${result.queuePosition}` };
    } catch (error) {
      if (this.duplicate(error)) throw new ConflictException('Вы уже зарегистрированы на это мероприятие');
      throw error;
    }
  }

  async cancel(registrationId: string, userId: string) {
    if (!Types.ObjectId.isValid(registrationId)) throw new NotFoundException('Регистрация не найдена');
    const registrationObjectId = new Types.ObjectId(registrationId); const userObjectId = new Types.ObjectId(userId);
    const result = await this.connection.transaction(async (session) => {
      const registration = await this.registrations.findOne({ _id: registrationObjectId, userId: userObjectId }).session(session);
      if (!registration) throw new NotFoundException('Регистрация не найдена');
      if (!registration.active || registration.status === RegistrationStatus.CANCELLED) {
        throw new ConflictException('Регистрация уже отменена');
      }
      const event = await this.events.findOneAndUpdate({ _id: registration.eventId }, { $inc: { guardVersion: 1 } }, { new: true, session });
      if (!event) throw new NotFoundException('Мероприятие не найдено');
      const previousStatus = registration.status;
      const cancelled = await this.registrations.findOneAndUpdate({ _id: registration._id, active: true, status: previousStatus, version: registration.version }, { $set: { active: false, status: RegistrationStatus.CANCELLED, cancelledAt: new Date() }, $inc: { version: 1 } }, { new: true, session });
      if (!cancelled) throw new ConflictException('Регистрация уже изменена');
      let promotedRegistration: RegistrationDocument | null = null;
      if (previousStatus === RegistrationStatus.WAITLISTED) {
        const removed = await this.waitlist.findOneAndUpdate({ registrationId: registration._id, status: WaitlistStatus.WAITING }, { $set: { status: WaitlistStatus.CANCELLED } }, { new: true, session });
        if (!removed) throw new ConflictException('Запись очереди не найдена');
      } else if (previousStatus === RegistrationStatus.CONFIRMED) {
        const next = await this.waitlist.findOne({ eventId: event._id, status: WaitlistStatus.WAITING }).sort({ joinedAt: 1, _id: 1 }).session(session);
        if (next) {
          const queueChanged = await this.waitlist.updateOne({ _id: next._id, status: WaitlistStatus.WAITING }, { $set: { status: WaitlistStatus.PROMOTED } }, { session });
          if (queueChanged.matchedCount !== 1) throw new ConflictException('Не удалось продвинуть очередь');
          promotedRegistration = await this.registrations.findOneAndUpdate({ _id: next.registrationId, active: true, status: RegistrationStatus.WAITLISTED }, { $set: { status: RegistrationStatus.CONFIRMED }, $inc: { version: 1 } }, { new: true, session });
          if (!promotedRegistration) throw new ConflictException('Регистрация участника очереди не найдена');
        } else {
          const decreased = await this.events.updateOne({ _id: event._id, guardVersion: event.guardVersion, confirmedCount: { $gt: 0 } }, { $inc: { confirmedCount: -1 } }, { session });
          if (decreased.matchedCount !== 1) throw new ConflictException('Не удалось освободить место');
        }
      }
      await this.history.create([{ registrationId: registration._id, eventId: event._id, userId: userObjectId, actorId: userObjectId, action: HistoryAction.CANCELLED, previousStatus, nextStatus: RegistrationStatus.CANCELLED }], { session });
      if (promotedRegistration) await this.history.create([{ registrationId: promotedRegistration._id, eventId: event._id, userId: promotedRegistration.userId, actorId: userObjectId, action: HistoryAction.PROMOTED, previousStatus: RegistrationStatus.WAITLISTED, nextStatus: RegistrationStatus.CONFIRMED }], { session });
      return { eventId: event._id.toString(), organizerId: event.organizerId.toString(), cancelledRegistrationId: registration._id.toString(), promoted: promotedRegistration ? { registrationId: promotedRegistration._id.toString(), userId: promotedRegistration.userId.toString() } : null };
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    this.cache.clearPrefix('events:');
    const { organizerId, ...publicResult } = result;
    this.gateway.notifyRegistration(result.eventId, userId, organizerId, { ...publicResult, userId, status: RegistrationStatus.CANCELLED, changed: 'cancelled' });
    if (result.promoted) this.gateway.notifyRegistration(result.eventId, result.promoted.userId, organizerId, { ...publicResult, userId: result.promoted.userId, status: RegistrationStatus.CONFIRMED, changed: 'promoted' });
    return { message: result.promoted ? 'Регистрация отменена. Следующий участник получил место' : 'Регистрация успешно отменена', ...publicResult };
  }

  async mine(userId: string, limit?: number) {
    const query = this.registrations.find({ userId, active: true })
      .populate({ path: 'eventId', populate: [{ path: 'categoryId', select: 'name' }, { path: 'organizerId', select: 'displayName' }] })
      .sort({ registeredAt: -1 });
    if (limit !== undefined) query.limit(limit);
    return query.lean();
  }
}
