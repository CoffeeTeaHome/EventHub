import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum UserRole {
  PARTICIPANT = 'PARTICIPANT',
  ORGANIZER = 'ORGANIZER',
  STAFF = 'STAFF',
}

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 80 })
  displayName!: string;

  @Prop({ required: true, lowercase: true, trim: true, maxlength: 254 })
  email!: string;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ required: true, enum: Object.values(UserRole), default: UserRole.PARTICIPANT })
  role!: UserRole;

  @Prop({ type: Boolean, default: true })
  active!: boolean;
}
export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ email: 1 }, { unique: true, name: 'uq_users_email' });

@Schema({ timestamps: true, collection: 'categories' })
export class Category {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 100 })
  name!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Category', default: null })
  parent_id!: Types.ObjectId | null;

  @Prop({ type: Boolean, default: true })
  active!: boolean;
}
export type CategoryDocument = HydratedDocument<Category>;
export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ parent_id: 1, name: 1 }, { name: 'ix_categories_parent_name' });

export enum EventStatus { DRAFT = 'DRAFT', PUBLISHED = 'PUBLISHED' }

@Schema({ _id: false })
export class EventParameters {
  @Prop({ type: String, default: 'Asia/Almaty', enum: ['Asia/Almaty'] })
  displayTimeZone!: string;
}
export const EventParametersSchema = SchemaFactory.createForClass(EventParameters);

@Schema({ timestamps: true, collection: 'events' })
export class Event {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  organizerId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Category', required: true })
  categoryId!: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 3, maxlength: 120 })
  title!: string;

  @Prop({ required: true, maxlength: 4000 })
  description!: string;

  @Prop({ type: Date, required: true })
  startsAt!: Date;

  @Prop({ type: Date, required: true })
  endsAt!: Date;

  @Prop({ type: Number, required: true, min: 1, validate: Number.isInteger })
  capacity!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  confirmedCount!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  guardVersion!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  version!: number;

  @Prop({ type: String, enum: Object.values(EventStatus), default: EventStatus.DRAFT })
  status!: EventStatus;

  @Prop({ type: Date })
  publishedAt?: Date;

  @Prop({ type: EventParametersSchema, default: () => ({}) })
  parameters!: EventParameters;
}
export type EventDocument = HydratedDocument<Event>;
export const EventSchema = SchemaFactory.createForClass(Event);
EventSchema.index({ status: 1, categoryId: 1, startsAt: 1 }, { name: 'ix_events_catalog' });
EventSchema.index({ organizerId: 1, startsAt: -1 }, { name: 'ix_events_organizer' });

export enum RegistrationStatus { CONFIRMED = 'CONFIRMED', WAITLISTED = 'WAITLISTED', CANCELLED = 'CANCELLED' }

@Schema({ timestamps: true, collection: 'registrations' })
export class Registration {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Event', required: true })
  eventId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(RegistrationStatus), required: true })
  status!: RegistrationStatus;

  @Prop({ type: Boolean, default: true })
  active!: boolean;

  @Prop({ type: Date, default: Date.now })
  registeredAt!: Date;

  @Prop({ type: Date, default: null })
  cancelledAt!: Date | null;

  @Prop({ type: Number, default: 0, min: 0 })
  version!: number;
}
export type RegistrationDocument = HydratedDocument<Registration>;
export const RegistrationSchema = SchemaFactory.createForClass(Registration);
RegistrationSchema.index({ eventId: 1, userId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: 'uq_active_registration' });
RegistrationSchema.index({ userId: 1, status: 1, registeredAt: -1 }, { name: 'ix_user_registrations' });

export enum WaitlistStatus { WAITING = 'WAITING', PROMOTED = 'PROMOTED', CANCELLED = 'CANCELLED' }
@Schema({ timestamps: true, collection: 'waitlist' })
export class Waitlist {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Event', required: true })
  eventId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Registration', required: true })
  registrationId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: Date, default: Date.now })
  joinedAt!: Date;

  @Prop({ type: String, enum: Object.values(WaitlistStatus), default: WaitlistStatus.WAITING })
  status!: WaitlistStatus;
}
export type WaitlistDocument = HydratedDocument<Waitlist>;
export const WaitlistSchema = SchemaFactory.createForClass(Waitlist);
WaitlistSchema.index({ eventId: 1, status: 1, joinedAt: 1, _id: 1 }, { name: 'ix_waitlist_fifo' });
WaitlistSchema.index({ registrationId: 1 }, { unique: true, partialFilterExpression: { status: WaitlistStatus.WAITING }, name: 'uq_waitlist_registration' });

@Schema({ timestamps: true, collection: 'attendance' })
export class Attendance {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Event', required: true })
  eventId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Registration', required: true })
  registrationId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  checkedInBy!: Types.ObjectId;

  @Prop({ type: Date, default: Date.now })
  checkedInAt!: Date;
}
export type AttendanceDocument = HydratedDocument<Attendance>;
export const AttendanceSchema = SchemaFactory.createForClass(Attendance);
AttendanceSchema.index({ registrationId: 1 }, { unique: true, name: 'uq_attendance_registration' });
AttendanceSchema.index({ eventId: 1, checkedInAt: 1 }, { name: 'ix_attendance_event_date' });

export enum HistoryAction { CONFIRMED = 'CONFIRMED', WAITLISTED = 'WAITLISTED', CANCELLED = 'CANCELLED', PROMOTED = 'PROMOTED' }
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'registration_history' })
export class RegistrationHistory {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Registration', required: true })
  registrationId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Event', required: true })
  eventId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  actorId!: Types.ObjectId;

  @Prop({ type: String, enum: Object.values(HistoryAction), required: true })
  action!: HistoryAction;

  @Prop({ type: String, enum: Object.values(RegistrationStatus), default: null })
  previousStatus!: RegistrationStatus | null;

  @Prop({ type: String, enum: Object.values(RegistrationStatus), default: null })
  nextStatus!: RegistrationStatus | null;
}
export type RegistrationHistoryDocument = HydratedDocument<RegistrationHistory>;
export const RegistrationHistorySchema = SchemaFactory.createForClass(RegistrationHistory);
RegistrationHistorySchema.index({ registrationId: 1, createdAt: 1 }, { name: 'ix_registration_history' });
RegistrationHistorySchema.index({ eventId: 1, createdAt: 1 }, { name: 'ix_event_history' });
