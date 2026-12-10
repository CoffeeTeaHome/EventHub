import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Attendance, Event, Registration, RegistrationStatus, UserRole } from '../database/schemas';
@Injectable()
export class AttendanceService {
  constructor(@InjectModel(Attendance.name) private readonly attendance: Model<Attendance>, @InjectModel(Event.name) private readonly events: Model<Event>, @InjectModel(Registration.name) private readonly registrations: Model<Registration>) {}
  async checkIn(registrationId: string, actorId: string, role: UserRole) {
    if (!Types.ObjectId.isValid(registrationId)) throw new NotFoundException('Регистрация не найдена');
    const registration = await this.registrations.findOne({ _id: registrationId, status: RegistrationStatus.CONFIRMED, active: true }).lean();
    if (!registration) throw new NotFoundException('Подтвержденная регистрация не найдена');
    const event = await this.events.findById(registration.eventId).lean();
    if (!event) throw new NotFoundException('Мероприятие не найдено');
    if (role === UserRole.ORGANIZER && event.organizerId.toString() !== actorId) throw new NotFoundException('Регистрация не найдена');
    try { return await this.attendance.create({ eventId: registration.eventId, registrationId: registration._id, userId: registration.userId, checkedInBy: new Types.ObjectId(actorId), checkedInAt: new Date() }); }
    catch (error) { if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new ConflictException('Посещение уже отмечено'); throw error; }
  }
}
