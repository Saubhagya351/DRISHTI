"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var TelemetryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const telemetry_entity_1 = require("./entities/telemetry.entity");
const train_entity_1 = require("./entities/train.entity");
const collision_entity_1 = require("./entities/collision.entity");
let TelemetryService = TelemetryService_1 = class TelemetryService {
    telemetryRepo;
    trainRepo;
    collisionRepo;
    logger = new common_1.Logger(TelemetryService_1.name);
    constructor(telemetryRepo, trainRepo, collisionRepo) {
        this.telemetryRepo = telemetryRepo;
        this.trainRepo = trainRepo;
        this.collisionRepo = collisionRepo;
    }
    async saveIncomingData(data) {
        try {
            if (data.a?.on)
                await this.upsertTrain('A', 'online');
            if (data.b?.on)
                await this.upsertTrain('B', 'online');
            if (data.a?.on) {
                await this.telemetryRepo.save({
                    trainId: 'A',
                    speed_cm_s: data.a.spd,
                    direction: data.a.dir,
                    motor_pwm: data.a.pwm,
                    distance_cm: data.a.us,
                    track_state: data.a.trk,
                    battery_voltage_v: 7.4,
                    acceleration_cms2: 0,
                });
            }
            if (data.b?.on) {
                await this.telemetryRepo.save({
                    trainId: 'B',
                    speed_cm_s: data.b.spd,
                    direction: data.b.dir,
                    motor_pwm: data.b.pwm,
                    distance_cm: data.b.us,
                    track_state: data.b.trk,
                    battery_voltage_v: 7.4,
                    acceleration_cms2: 0,
                });
            }
            if (data.alert > 0) {
                await this.collisionRepo.save({
                    alert_level: data.alert,
                    distance_mm: data.dist,
                    time_to_collision_ms: data.ttc !== 65535 ? data.ttc : null,
                    same_track: data.same_track,
                });
            }
        }
        catch (error) {
            this.logger.error(`Error saving telemetry: ${error.message}`);
        }
    }
    async upsertTrain(id, status) {
        let train = await this.trainRepo.findOne({ where: { id } });
        if (!train) {
            train = this.trainRepo.create({ id, status });
        }
        else {
            train.status = status;
        }
        await this.trainRepo.save(train);
    }
    async getRecentTelemetry(trainId, limit = 100) {
        return this.telemetryRepo.find({
            where: { trainId },
            order: { timestamp: 'DESC' },
            take: limit,
        });
    }
    async getRecentCollisions(limit = 50) {
        return this.collisionRepo.find({
            order: { timestamp: 'DESC' },
            take: limit,
        });
    }
};
exports.TelemetryService = TelemetryService;
exports.TelemetryService = TelemetryService = TelemetryService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(telemetry_entity_1.Telemetry)),
    __param(1, (0, typeorm_1.InjectRepository)(train_entity_1.Train)),
    __param(2, (0, typeorm_1.InjectRepository)(collision_entity_1.CollisionEvent)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], TelemetryService);
//# sourceMappingURL=telemetry.service.js.map