import { TelemetryService } from './telemetry.service';
export declare class AppController {
    private readonly telemetryService;
    constructor(telemetryService: TelemetryService);
    getStatus(): {
        status: string;
        system: string;
    };
    getNetworkHealth(): {
        latency_ms: number;
        packet_loss_percent: number;
        reliability_percent: number;
        last_sync: string;
    };
    getCollisionStats(range?: string): {
        total: number;
        avoided: number;
        avgTTC: number;
        maxDistance: number;
        minDistance: number;
    };
    getRealtimeMetrics(id: string): {
        id: string;
        speed_cm_s: number;
        acceleration_cm_s2: number;
        distance_cm: number;
        estimated_ttc_s: number;
        motor_pwm: number;
        battery_v: number;
        track_state: string;
        timestamp: number;
    };
    exportTelemetry(id: string, format?: string): {
        message: string;
        downloadUrl: string;
    };
    subscribeToAlerts(body: any): {
        success: boolean;
        message: string;
    };
    getTelemetry(trainId: string, limit: string): Promise<import("./entities/telemetry.entity").Telemetry[]>;
    getCollisions(limit: string): Promise<import("./entities/collision.entity").CollisionEvent[]>;
}
