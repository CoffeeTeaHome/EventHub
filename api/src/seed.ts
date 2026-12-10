import 'reflect-metadata';
import 'dotenv/config';
import mongoose from 'mongoose';
import * as bcrypt from 'bcryptjs';
import {
  AttendanceSchema, CategorySchema, EventSchema, EventStatus, HistoryAction,
  RegistrationSchema, RegistrationStatus, RegistrationHistorySchema,
  UserRole, UserSchema, WaitlistSchema, WaitlistStatus,
} from './database/schemas';

async function main() {
  const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/eventhub_ready?replicaSet=eventhub-rs';
  await mongoose.connect(uri);
  const User = mongoose.model('User', UserSchema);
  const Category = mongoose.model('Category', CategorySchema);
  const Event = mongoose.model('Event', EventSchema);
  const Registration = mongoose.model('Registration', RegistrationSchema);
  const Waitlist = mongoose.model('Waitlist', WaitlistSchema);
  const Attendance = mongoose.model('Attendance', AttendanceSchema);
  const History = mongoose.model('RegistrationHistory', RegistrationHistorySchema);
  const passwordHash = await bcrypt.hash('EventHubDemo!2026', 12);
  const accounts = [
    { email: 'organizer@eventhub.local', displayName: 'Мария Орлова', role: UserRole.ORGANIZER },
    { email: 'student1@eventhub.local', displayName: 'Алексей Смирнов', role: UserRole.PARTICIPANT },
    { email: 'student2@eventhub.local', displayName: 'Дарья Волкова', role: UserRole.PARTICIPANT },
    { email: 'staff@eventhub.local', displayName: 'Илья Соколов', role: UserRole.STAFF },
    { email: 'outsider@eventhub.local', displayName: 'Никита Павлов', role: UserRole.PARTICIPANT },
  ];
  const users: Record<string, any> = {};
  for (const account of accounts) {
    users[account.email] = await User.findOneAndUpdate({ email: account.email }, { $set: { displayName: account.displayName, passwordHash, role: account.role, active: true } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }
  const categoryNames = ['Наука и технологии', 'Культура', 'Спорт', 'Образование'];
  const categories: any[] = [];
  for (const name of categoryNames) categories.push(await Category.findOneAndUpdate({ name }, { $set: { name, active: true, parent_id: null } }, { upsert: true, new: true }));
  // Keep one real parent-child relation in the demo category tree.
  await Category.updateOne({ _id: categories[3]._id }, { $set: { parent_id: categories[0]._id } });

  const demoEvents = await Event.find({ title: /^EventHub Demo:/ }).select('_id');
  const demoIds = demoEvents.map((event) => event._id);
  if (demoIds.length) {
    await Promise.all([
      Registration.deleteMany({ eventId: { $in: demoIds } }),
      Waitlist.deleteMany({ eventId: { $in: demoIds } }),
      Attendance.deleteMany({ eventId: { $in: demoIds } }),
      History.deleteMany({ eventId: { $in: demoIds } }),
      Event.deleteMany({ _id: { $in: demoIds } }),
    ]);
  }

  const now = new Date();
  const mainEvent = await Event.create({ organizerId: users['organizer@eventhub.local']._id, categoryId: categories[0]._id, title: 'EventHub Demo: День открытых проектов', description: 'Демонстрационное мероприятие с одним свободным местом. Зарегистрируйте двух участников и покажите автоматическое продвижение очереди.', startsAt: new Date(now.getTime() + 7 * 86400000), endsAt: new Date(now.getTime() + 7 * 86400000 + 2 * 3600000), capacity: 1, confirmedCount: 0, guardVersion: 0, version: 1, status: EventStatus.PUBLISHED, publishedAt: now, parameters: { displayTimeZone: 'Asia/Almaty' } });

  const participants = [users['student1@eventhub.local'], users['student2@eventhub.local'], users['outsider@eventhub.local']];
  let operationCount = 0;
  for (let i = 0; i < 10; i++) {
    const confirmed: any[] = [];
    const event = await Event.create({ organizerId: users['organizer@eventhub.local']._id, categoryId: categories[i % categories.length]._id, title: `EventHub Demo: Мероприятие ${i + 1}`, description: `Демонстрационные связанные данные №${i + 1}.`, startsAt: new Date(now.getTime() + (i + 1) * 86400000), endsAt: new Date(now.getTime() + (i + 1) * 86400000 + 90 * 60000), capacity: 5, confirmedCount: 0, guardVersion: 0, version: 1, status: EventStatus.PUBLISHED, publishedAt: now, parameters: { displayTimeZone: 'Asia/Almaty' } });
    for (let j = 0; j < participants.length; j++) {
      const mode = (i + j) % 3;
      const status = mode === 0 ? RegistrationStatus.CONFIRMED : mode === 1 ? RegistrationStatus.WAITLISTED : RegistrationStatus.CANCELLED;
      const [registration] = await Registration.create([{ eventId: event._id, userId: participants[j]._id, status, active: status !== RegistrationStatus.CANCELLED, registeredAt: new Date(now.getTime() - (i * 3 + j) * 60000), cancelledAt: status === RegistrationStatus.CANCELLED ? now : null, version: status === RegistrationStatus.CANCELLED ? 1 : 0 }]);
      operationCount++;
      if (status === RegistrationStatus.CONFIRMED) {
        confirmed.push(registration);
        if ((i + j) % 2 === 0) await Attendance.create({ eventId: event._id, registrationId: registration._id, userId: registration.userId, checkedInBy: users['staff@eventhub.local']._id, checkedInAt: now });
      }
      if (status === RegistrationStatus.WAITLISTED) await Waitlist.create({ eventId: event._id, registrationId: registration._id, userId: registration.userId, joinedAt: registration.registeredAt, status: WaitlistStatus.WAITING });
      await History.create({ registrationId: registration._id, eventId: event._id, userId: registration.userId, actorId: registration.userId, action: status === RegistrationStatus.CONFIRMED ? HistoryAction.CONFIRMED : status === RegistrationStatus.WAITLISTED ? HistoryAction.WAITLISTED : HistoryAction.CANCELLED, previousStatus: null, nextStatus: status });
    }
    await Event.updateOne({ _id: event._id }, { $set: { confirmedCount: confirmed.length } });
  }
  console.log(`Seed complete. Accounts: ${accounts.length}; demo event: ${mainEvent._id}; related registrations: ${operationCount}.`);
  await mongoose.disconnect();
}
main().catch(async (error) => { console.error(error); await mongoose.disconnect().catch(() => undefined); process.exitCode = 1; });
