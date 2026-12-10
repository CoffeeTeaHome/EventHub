import { BadGatewayException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Attendance, Category, Event, Registration, RegistrationStatus, UserRole } from '../database/schemas';

@Injectable()
export class ReportsService {
  constructor(@InjectModel(Event.name) private readonly events: Model<Event>, @InjectModel(Registration.name) private readonly registrations: Model<Registration>, @InjectModel(Attendance.name) private readonly attendance: Model<Attendance>, @InjectModel(Category.name) private readonly categories: Model<Category>) {}
  async eventReport(eventId: string, actorId: string, role: UserRole) {
    if (!Types.ObjectId.isValid(eventId)) throw new NotFoundException('Мероприятие не найдено');
    const event = await this.events.findById(eventId).populate('categoryId', 'name').lean();
    if (!event) throw new NotFoundException('Мероприятие не найдено');
    if (role === UserRole.ORGANIZER && event.organizerId.toString() !== actorId) throw new NotFoundException('Мероприятие не найдено');
    if (role !== UserRole.ORGANIZER && role !== UserRole.STAFF) throw new ForbiddenException('Недостаточно прав');
    const [registered, attended] = await Promise.all([
      this.registrations.countDocuments({ eventId: event._id, status: RegistrationStatus.CONFIRMED, active: true }),
      this.attendance.countDocuments({ eventId: event._id }),
    ]);
    const serviceSummary = await this.summaryViaReportService([{ group: 'confirmed', value: registered }, { group: 'attended', value: attended }]);
    return { eventId, title: event.title, category: (event.categoryId as any)?.name ?? 'Без категории', capacity: event.capacity, confirmed: registered, attended, fillPercent: event.capacity ? Math.round(registered / event.capacity * 10000) / 100 : 0, attendancePercent: registered ? Math.round(attended / registered * 10000) / 100 : 0, serviceSummary };
  }

  async categoryReport(actorId: string, role: UserRole) {
    if (role !== UserRole.ORGANIZER && role !== UserRole.STAFF) throw new ForbiddenException('Недостаточно прав');
    const eventFilter = role === UserRole.ORGANIZER ? { organizerId: new Types.ObjectId(actorId) } : {};
    const pipeline: any[] = [
      { $match: eventFilter },
      { $lookup: { from: 'registrations', localField: '_id', foreignField: 'eventId', as: 'registrations' } },
      { $lookup: { from: 'attendance', localField: '_id', foreignField: 'eventId', as: 'attendanceRows' } },
      { $group: {
        _id: '$categoryId',
        registered: { $sum: { $size: { $filter: { input: '$registrations', as: 'r', cond: { $and: [ { $eq: ['$$r.status', RegistrationStatus.CONFIRMED] }, { $eq: ['$$r.active', true] } ] } } } } },
        attended: { $sum: { $size: '$attendanceRows' } },
      } },
    ];
    const grouped = await this.events.aggregate(pipeline);
    const categoryIds = grouped.map((item: any) => item._id);
    const categories = await this.categories.find({ _id: { $in: categoryIds } }).lean();
    const names = new Map(categories.map((item: any) => [item._id.toString(), item.name]));
    const items = grouped.map((item: any) => ({ categoryId: item._id.toString(), category: names.get(item._id.toString()) ?? 'Без категории', registered: item.registered, attended: item.attended }));
    const serviceSummary = await this.summaryViaReportService(items.flatMap((item) => [{ group: `${item.category}: registered`, value: item.registered }, { group: `${item.category}: attended`, value: item.attended }]));
    return { items, serviceSummary };
  }

  async summaryViaReportService(facts: Array<{ group: string; value: number }>) {
    const url = process.env.REPORT_SERVICE_URL;
    const key = process.env.REPORT_INTERNAL_KEY;
    if (!url || !key) throw new ServiceUnavailableException('Report service is not configured');
    if (facts.length > 5000) throw new BadGatewayException('Too many report facts');
    try {
      const response = await fetch(`${url}/summary`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-key': key }, body: JSON.stringify({ facts }), signal: AbortSignal.timeout(3000) });
      if (!response.ok) throw new Error(`Report service returned ${response.status}`);
      return await response.json();
    } catch { throw new ServiceUnavailableException('Сервис отчётов временно недоступен'); }
  }
}
