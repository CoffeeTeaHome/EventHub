import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';
import { RequestMethod } from '@nestjs/common';
import { User, UserRole, Category, Event, EventStatus, Registration, RegistrationStatus, Waitlist, WaitlistStatus, Attendance, RegistrationHistory } from '../src/database/schemas';
import * as bcrypt from 'bcryptjs';

describe('EventHub HTTP integration (eventhub_ready_test)', () => {
  let app: INestApplication;
  let users: Model<User>; let categories: Model<Category>; let events: Model<Event>; let registrations: Model<Registration>; let waitlist: Model<Waitlist>; let attendance: Model<Attendance>; let history: Model<RegistrationHistory>;
  let participantToken = ''; let secondToken = ''; let secondUserId = ''; let staffToken = ''; let firstRegistrationId = ''; let secondRegistrationId = ''; let eventId = ''; let concurrentEventId = ''; let organizerId = ''; let categoryId = '';
  const testUri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/eventhub_ready_test?replicaSet=eventhub-rs';
  beforeAll(async () => {
    process.env.MONGODB_URI = testUri;
    process.env.JWT_SECRET = 'test-secret-at-least-32-characters-long';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication(); app.setGlobalPrefix('api/v1', { exclude: [{ path: 'graphql', method: RequestMethod.ALL }] }); app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })); app.useGlobalFilters(new HttpExceptionFilter()); await app.init();
    users = app.get(getModelToken(User.name)); categories = app.get(getModelToken(Category.name)); events = app.get(getModelToken(Event.name)); registrations = app.get(getModelToken(Registration.name)); waitlist = app.get(getModelToken(Waitlist.name)); attendance = app.get(getModelToken(Attendance.name)); history = app.get(getModelToken(RegistrationHistory.name));
    await app.get(getConnectionToken()).dropDatabase();
    await Promise.all([users.syncIndexes(), categories.syncIndexes(), events.syncIndexes(), registrations.syncIndexes(), waitlist.syncIndexes(), attendance.syncIndexes(), history.syncIndexes()]);
    const organizer = await users.create({ displayName: 'Test Organizer', email: 'organizer-test@eventhub.local', passwordHash: await bcrypt.hash('EventHubTest!2026', 10), role: UserRole.ORGANIZER, active: true }); organizerId = organizer._id.toString();
    await users.create({ displayName: 'Test Staff', email: 'staff-test@eventhub.local', passwordHash: await bcrypt.hash('EventHubTest!2026', 10), role: UserRole.STAFF, active: true });
    const category = await categories.create({ name: 'Test category', parent_id: null, active: true }); categoryId = category._id.toString();
    const event = await events.create({ organizerId: organizer._id, categoryId: category._id, title: 'Test Event', description: 'Integration test event', startsAt: new Date(Date.now() + 86400000), endsAt: new Date(Date.now() + 90000000), capacity: 1, confirmedCount: 0, guardVersion: 0, version: 1, status: EventStatus.PUBLISHED, publishedAt: new Date() }); eventId = event._id.toString();
    const concurrentEvent = await events.create({ organizerId: organizer._id, categoryId: category._id, title: 'Concurrent Test Event', description: 'Concurrent reservation test', startsAt: new Date(Date.now() + 172800000), endsAt: new Date(Date.now() + 176400000), capacity: 1, confirmedCount: 0, guardVersion: 0, version: 1, status: EventStatus.PUBLISHED, publishedAt: new Date() }); concurrentEventId = concurrentEvent._id.toString();
  });
  afterAll(async () => { await app?.close(); });
  it('registers a participant with an ordinary role', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send({ displayName: 'Test Participant', email: 'participant-test@eventhub.local', password: 'EventHubTest!2026' }).expect(201);
    expect(response.body.user.role).toBe(UserRole.PARTICIPANT); participantToken = response.body.accessToken;
  });
  it('rejects unknown registration fields', async () => { await request(app.getHttpServer()).post('/api/v1/auth/register').send({ displayName: 'Bad User', email: 'bad@eventhub.local', password: 'EventHubTest!2026', role: 'ORGANIZER' }).expect(400); });
  it('returns the current user only with a bearer token', async () => { await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401); await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${participantToken}`).expect(200); });
  it('logs in with a common safe error for invalid credentials', async () => { const res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'participant-test@eventhub.local', password: 'wrong' }).expect(401); expect(res.body.error.message).toBe('Неверный email или пароль'); });
  it('confirms the first registration', async () => { const response = await request(app.getHttpServer()).post(`/api/v1/events/${eventId}/register`).set('Authorization', `Bearer ${participantToken}`).expect(201); expect(response.body.status).toBe('CONFIRMED'); firstRegistrationId = response.body.registrationId; });
  it('creates a second participant account for the queue test', async () => { const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send({ displayName: 'Second Test Participant', email: 'participant2-test@eventhub.local', password: 'EventHubTest!2026' }).expect(201); secondToken = response.body.accessToken; secondUserId = response.body.user.id; });
  it('puts the second participant into the waitlist', async () => { const response = await request(app.getHttpServer()).post(`/api/v1/events/${eventId}/register`).set('Authorization', `Bearer ${secondToken}`).expect(201); expect(response.body.status).toBe('WAITLISTED'); secondRegistrationId = response.body.registrationId; });
  it('rejects a second active registration from the same participant', async () => { await request(app.getHttpServer()).post(`/api/v1/events/${eventId}/register`).set('Authorization', `Bearer ${participantToken}`).expect(409); });
  it('promotes the earliest waiting participant when the confirmed participant cancels', async () => { await request(app.getHttpServer()).post(`/api/v1/registrations/${firstRegistrationId}/cancel`).set('Authorization', `Bearer ${participantToken}`).expect(200); const active = await registrations.findOne({
    eventId,
    userId: secondUserId,
    active: true,
    status: RegistrationStatus.CONFIRMED,
  }).lean(); expect(active).toBeTruthy(); });
  it('rejects a repeated cancellation without freeing the place twice', async () => { await request(app.getHttpServer()).post(`/api/v1/registrations/${firstRegistrationId}/cancel`).set('Authorization', `Bearer ${participantToken}`).expect(409); });
  it('rejects a participant trying to read the organizer registration list', async () => { await request(app.getHttpServer()).get(`/api/v1/events/${eventId}/registrations`).set('Authorization', `Bearer ${participantToken}`).expect(403); });
  it('allows staff to check in the promoted participant once', async () => { const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'staff-test@eventhub.local', password: 'EventHubTest!2026' }).expect(200); staffToken = login.body.accessToken; await request(app.getHttpServer()).post(`/api/v1/registrations/${secondRegistrationId}/check-in`).set('Authorization', `Bearer ${staffToken}`).expect(201); });
  it('rejects a duplicate attendance mark', async () => { await request(app.getHttpServer()).post(`/api/v1/registrations/${secondRegistrationId}/check-in`).set('Authorization', `Bearer ${staffToken}`).expect(409); });
  it('serves the GraphQL event query', async () => { const response = await request(app.getHttpServer()).post('/graphql').send({ query: '{ events(page: 1) { total items { id title capacity } } }' }).expect(200); expect(response.body.data.events.total).toBeGreaterThan(0); });
  it('requires authentication for private GraphQL registrations', async () => { const response = await request(app.getHttpServer()).post('/graphql').send({ query: '{ myRegistrations { id status } }' }).expect(200); expect(response.body.errors).toBeDefined(); });
  it('limits private GraphQL registration results', async () => { const response = await request(app.getHttpServer()).post('/graphql').set('Authorization', `Bearer ${secondToken}`).send({ query: '{ myRegistrations(limit: 1) { id status } }' }).expect(200); expect(response.body.data.myRegistrations.length).toBeLessThanOrEqual(1); });
  it('rejects an invalid category identifier inside GraphQL', async () => { const response = await request(app.getHttpServer()).post('/graphql').send({ query: '{ events(filter: { categoryId: \"not-an-object-id\" }) { total } }' }).expect(200); expect(response.body.errors).toBeDefined(); });
  it('exposes only published events in the catalog', async () => { const res = await request(app.getHttpServer()).get('/api/v1/events').expect(200); expect(res.body.items.some((x: any) => x._id === eventId)).toBe(true); });
  it('returns the participant active registration list', async () => { const res = await request(app.getHttpServer()).get('/api/v1/registrations/mine').set('Authorization', `Bearer ${secondToken}`).expect(200); expect(res.body.length).toBe(1); });
  it('serializes two simultaneous requests for the final place', async () => {
    const responses = await Promise.all([
      request(app.getHttpServer()).post(`/api/v1/events/${concurrentEventId}/register`).set('Authorization', `Bearer ${participantToken}`),
      request(app.getHttpServer()).post(`/api/v1/events/${concurrentEventId}/register`).set('Authorization', `Bearer ${secondToken}`),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 201]);
    const event = await events.findById(concurrentEventId).lean();
    expect(event?.confirmedCount).toBe(1);
    expect(await registrations.countDocuments({ eventId: concurrentEventId, status: RegistrationStatus.CONFIRMED, active: true })).toBe(1);
    expect(
      await waitlist.countDocuments({
        eventId: concurrentEventId,
        status: WaitlistStatus.WAITING,
      }),
    ).toBe(1);
    expect(responses.map((response) => response.body.status).sort()).toEqual(['CONFIRMED', 'WAITLISTED']);
  });
});
