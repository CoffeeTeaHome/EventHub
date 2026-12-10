import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { EventsModule } from '../events/events.module';
import { RegistrationsModule } from '../registrations/registrations.module';
import { GraphqlController } from './graphql.controller';
@Module({ imports: [DatabaseModule, AuthModule, EventsModule, RegistrationsModule], controllers: [GraphqlController] })
export class GraphqlModule {}
