import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { EventsGateway } from './events.gateway';
@Module({ imports: [AuthModule, DatabaseModule], providers: [EventsGateway], exports: [EventsGateway] })
export class RealtimeModule {}
