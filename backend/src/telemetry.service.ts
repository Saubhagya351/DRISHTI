import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Telemetry } from './entities/telemetry.entity';
import { Train } from './entities/train.entity';
import { CollisionEvent } from './entities/collision.entity';

@Injectable()
export class TelemetryService {
  private readonly logger = new Logger(TelemetryService.name);

  constructor(
    @InjectRepository(Telemetry)
    private telemetryRepo: Repository<Telemetry>,
    @InjectRepository(Train)
    private trainRepo: Repository<Train>,
    @InjectRepository(CollisionEvent)
    private collisionRepo: Repository<CollisionEvent>,
  ) {}

  async saveIncomingData(data: any) {
    try {
      // Create/Update Trains
      if (data.a?.on) await this.upsertTrain('A', 'online');
      if (data.b?.on) await this.upsertTrain('B', 'online');

      // Save Telemetry for A
      if (data.a?.on) {
        await this.telemetryRepo.save({
          trainId: 'A',
          speed_cm_s: data.a.spd,
          direction: data.a.dir,
          motor_pwm: data.a.pwm,
          distance_cm: data.a.us,
          track_state: data.a.trk,
          battery_voltage_v: 7.4, // placeholder
          acceleration_cms2: 0,   // placeholder
        });
      }

      // Save Telemetry for B
      if (data.b?.on) {
        await this.telemetryRepo.save({
          trainId: 'B',
          speed_cm_s: data.b.spd,
          direction: data.b.dir,
          motor_pwm: data.b.pwm,
          distance_cm: data.b.us,
          track_state: data.b.trk,
          battery_voltage_v: 7.4, // placeholder
          acceleration_cms2: 0,   // placeholder
        });
      }

      // Log Collision Events if Alert level is elevated (>0)
      if (data.alert > 0) {
        await this.collisionRepo.save({
          alert_level: data.alert,
          distance_mm: data.dist,
          time_to_collision_ms: data.ttc !== 65535 ? data.ttc : null,
          same_track: data.same_track,
        });
      }

    } catch (error) {
      this.logger.error(`Error saving telemetry: ${error.message}`);
    }
  }

  private async upsertTrain(id: string, status: string) {
    let train = await this.trainRepo.findOne({ where: { id } });
    if (!train) {
      train = this.trainRepo.create({ id, status });
    } else {
      train.status = status;
    }
    await this.trainRepo.save(train);
  }

  async getRecentTelemetry(trainId: string, limit: number = 100) {
    return this.telemetryRepo.find({
      where: { trainId },
      order: { timestamp: 'DESC' },
      take: limit,
    });
  }

  async getRecentCollisions(limit: number = 50) {
    return this.collisionRepo.find({
      order: { timestamp: 'DESC' },
      take: limit,
    });
  }
}
