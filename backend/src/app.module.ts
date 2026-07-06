import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TelemetryService } from './telemetry.service';
import { SerialIngestionService } from './serial.service';
import { DashboardGateway } from './dashboard.gateway';

import { Train } from './entities/train.entity';
import { Telemetry } from './entities/telemetry.entity';
import { CollisionEvent } from './entities/collision.entity';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || '123456',
      database: 'KAVACH_DB',
      entities: [Train, Telemetry, CollisionEvent],
      synchronize: true, // Auto-create tables on startup
    }),
    TypeOrmModule.forFeature([Train, Telemetry, CollisionEvent]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    TelemetryService,
    DashboardGateway,
    SerialIngestionService, // Keep this last as it relies on others
  ],
})
export class AppModule { }
