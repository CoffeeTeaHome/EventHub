import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { CacheModule } from '../common/cache.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
@Module({ imports: [DatabaseModule, AuthModule, RealtimeModule, CacheModule], controllers: [EventsController], providers: [EventsService], exports: [EventsService] })
export class EventsModule {}
