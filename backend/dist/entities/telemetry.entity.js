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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Telemetry = void 0;
const typeorm_1 = require("typeorm");
const train_entity_1 = require("./train.entity");
let Telemetry = class Telemetry {
    id;
    train;
    trainId;
    speed_cm_s;
    direction;
    distance_cm;
    track_state;
    motor_pwm;
    battery_voltage_v;
    acceleration_cms2;
    ttc_seconds;
    timestamp;
};
exports.Telemetry = Telemetry;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], Telemetry.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => train_entity_1.Train),
    (0, typeorm_1.JoinColumn)({ name: 'train_id' }),
    __metadata("design:type", train_entity_1.Train)
], Telemetry.prototype, "train", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'train_id' }),
    __metadata("design:type", String)
], Telemetry.prototype, "trainId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "speed_cm_s", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "direction", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "distance_cm", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "track_state", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "motor_pwm", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'float' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "battery_voltage_v", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'float' }),
    __metadata("design:type", Number)
], Telemetry.prototype, "acceleration_cms2", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'float', nullable: true }),
    __metadata("design:type", Number)
], Telemetry.prototype, "ttc_seconds", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], Telemetry.prototype, "timestamp", void 0);
exports.Telemetry = Telemetry = __decorate([
    (0, typeorm_1.Entity)('telemetry')
], Telemetry);
//# sourceMappingURL=telemetry.entity.js.map