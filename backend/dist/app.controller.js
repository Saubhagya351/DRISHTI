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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppController = void 0;
const common_1 = require("@nestjs/common");
const telemetry_service_1 = require("./telemetry.service");
let AppController = class AppController {
    telemetryService;
    constructor(telemetryService) {
        this.telemetryService = telemetryService;
    }
    getStatus() {
        return { status: 'online', system: 'Train Anti-Collision Backend' };
    }
    getNetworkHealth() {
        return {
            latency_ms: 42,
            packet_loss_percent: 0,
            reliability_percent: 99.8,
            last_sync: new Date().toISOString()
        };
    }
    getCollisionStats(range = 'day') {
        return {
            total: 3,
            avoided: 3,
            avgTTC: 1.8,
            maxDistance: 245,
            minDistance: 32
        };
    }
    getRealtimeMetrics(id) {
        return {
            id,
            speed_cm_s: 45.3,
            acceleration_cm_s2: 2.1,
            distance_cm: 120,
            estimated_ttc_s: 2.8,
            motor_pwm: 128,
            battery_v: 4.87,
            track_state: 'on_track',
            timestamp: Date.now()
        };
    }
    exportTelemetry(id, format = 'json') {
        return {
            message: 'Export generated',
            downloadUrl: `/exports/${id}_data.${format}`
        };
    }
    subscribeToAlerts(body) {
        return {
            success: true,
            message: `Subscribed to ${body.channel || 'all'} alerts via ${body.type || 'email'}`
        };
    }
    async getTelemetry(trainId, limit) {
        const lim = parseInt(limit) || 100;
        return this.telemetryService.getRecentTelemetry(trainId, lim);
    }
    async getCollisions(limit) {
        const lim = parseInt(limit) || 50;
        return this.telemetryService.getRecentCollisions(lim);
    }
};
exports.AppController = AppController;
__decorate([
    (0, common_1.Get)('status'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getStatus", null);
__decorate([
    (0, common_1.Get)('health/network'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getNetworkHealth", null);
__decorate([
    (0, common_1.Get)('collisions/statistics'),
    __param(0, (0, common_1.Query)('range')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getCollisionStats", null);
__decorate([
    (0, common_1.Get)('trains/:id/metrics/realtime'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getRealtimeMetrics", null);
__decorate([
    (0, common_1.Get)('trains/:id/telemetry/export'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('format')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "exportTelemetry", null);
__decorate([
    (0, common_1.Post)('alerts/subscribe'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "subscribeToAlerts", null);
__decorate([
    (0, common_1.Get)('telemetry/:trainId'),
    __param(0, (0, common_1.Param)('trainId')),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getTelemetry", null);
__decorate([
    (0, common_1.Get)('collisions'),
    __param(0, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getCollisions", null);
exports.AppController = AppController = __decorate([
    (0, common_1.Controller)('api'),
    __metadata("design:paramtypes", [telemetry_service_1.TelemetryService])
], AppController);
//# sourceMappingURL=app.controller.js.map