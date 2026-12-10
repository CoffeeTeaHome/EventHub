import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { CacheModule } from '../common/cache.module';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';
@Module({ imports: [DatabaseModule, AuthModule, RealtimeModule, CacheModule], controllers: [RegistrationsController], providers: [RegistrationsService], exports: [RegistrationsService] })
export class RegistrationsModule {}
