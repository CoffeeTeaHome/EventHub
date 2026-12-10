import { Injectable } from '@nestjs/common';
import { WebSocketGateway, WebSocketServer, OnGatewayConnection, ConnectedSocket, MessageBody, SubscribeMessage } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Server, Socket } from 'socket.io';
import { User, Event, EventStatus } from '../database/schemas';

@WebSocketGateway({ cors: { origin: (process.env.WEB_ORIGIN ?? 'http://localhost:3001').split(','), credentials: false } })
@Injectable()
export class EventsGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  constructor(private readonly jwt: JwtService, @InjectModel(User.name) private readonly users: Model<User>, @InjectModel(Event.name) private readonly events: Model<Event>) {}
  async handleConnection(client: Socket) {
    const token = (client.handshake.auth?.token as string | undefined) ?? client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) { client.disconnect(true); return; }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; exp?: number }>(token);
      if (!Types.ObjectId.isValid(payload.sub)) { client.disconnect(true); return; }
      const user = await this.users.findOne({ _id: payload.sub, active: true }).lean();
      if (!user) { client.disconnect(true); return; }
      client.data.userId = user._id.toString();
      client.data.role = user.role;
      await client.join(`user:${user._id.toString()}`);
      if (payload.exp) {
        const millisecondsUntilExpiry = Math.max(0, payload.exp * 1000 - Date.now());
        const expiryTimer = setTimeout(() => client.disconnect(true), millisecondsUntilExpiry);
        client.once('disconnect', () => clearTimeout(expiryTimer));
      }
    } catch { client.disconnect(true); }
  }
  @SubscribeMessage('watch.event')
  async watchEvent(@ConnectedSocket() client: Socket, @MessageBody() body: { eventId: string }) {
    if (!client.data.userId || !Types.ObjectId.isValid(body?.eventId)) return { ok: false };
    const event = await this.events.findOne({ _id: body.eventId, status: EventStatus.PUBLISHED }).select('_id').lean();
    if (!event) return { ok: false };
    await client.join(`event:${body.eventId}`);
    return { ok: true, eventId: body.eventId };
  }
  notifyRegistration(eventId: string, userId: string, organizerId: string, payload: unknown) {
    if (!this.server) return;
    const changed = payload && typeof payload === 'object' && 'changed' in payload
      ? String((payload as { changed: unknown }).changed)
      : 'updated';
    this.server.to(`user:${userId}`).emit('registration.changed', payload);
    if (organizerId && organizerId !== userId) {
      // The organizer receives the registration change for their own event.
      this.server.to(`user:${organizerId}`).emit('registration.changed', payload);
    }
    // The public event room receives only an anonymous capacity-change notice.
    this.server.to(`event:${eventId}`).emit('event.capacity.changed', { eventId, changed });
  }
  notifyEvent(eventId: string, payload: unknown) { if (this.server) this.server.to(`event:${eventId}`).emit('event.capacity.changed', payload); }
}
