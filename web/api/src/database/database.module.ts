import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Attendance, AttendanceSchema, Category, CategorySchema, Event, EventSchema,
  Registration, RegistrationHistory, RegistrationHistorySchema, RegistrationSchema,
  User, UserSchema, Waitlist, WaitlistSchema,
} from './schemas';

@Global()
@Module({
  imports: [MongooseModule.forFeature([
    { name: User.name, schema: UserSchema },
    { name: Category.name, schema: CategorySchema },
    { name: Event.name, schema: EventSchema },
    { name: Registration.name, schema: RegistrationSchema },
    { name: Waitlist.name, schema: WaitlistSchema },
    { name: Attendance.name, schema: AttendanceSchema },
    { name: RegistrationHistory.name, schema: RegistrationHistorySchema },
  ])],
  exports: [MongooseModule],
})
export class DatabaseModule {}
