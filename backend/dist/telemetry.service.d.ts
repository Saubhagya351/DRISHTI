import { Repository } from 'typeorm';
import { Telemetry } from './entities/telemetry.entity';
import { Train } from './entities/train.entity';
import { CollisionEvent } from './entities/collision.entity';
export declare class TelemetryService {
    private telemetryRepo;
    private trainRepo;
    private collisionRepo;
    private readonly logger;
    constructor(telemetryRepo: Repository<Telemetry>, trainRepo: Repository<Train>, collisionRepo: Repository<CollisionEvent>);
    saveIncomingData(data: any): Promise<void>;
    private upsertTrain;
    getRecentTelemetry(trainId: string, limit?: number): Promise<Telemetry[]>;
    getRecentCollisions(limit?: number): Promise<CollisionEvent[]>;
}
