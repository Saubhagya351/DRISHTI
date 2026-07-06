import { OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { TelemetryService } from './telemetry.service';
import { DashboardGateway } from './dashboard.gateway';
export declare class SerialIngestionService implements OnModuleInit, OnModuleDestroy {
    private readonly telemetryService;
    private readonly dashboardGateway;
    private readonly logger;
    private port;
    private reconnectTimer;
    private reconnectAttempt;
    private isConnecting;
    constructor(telemetryService: TelemetryService, dashboardGateway: DashboardGateway);
    onModuleInit(): void;
    onModuleDestroy(): void;
    handleFrontendCommand(cmd: any): void;
    private connectToSerial;
    private mockTimer;
    private mockState;
    private startMockTelemetry;
    private stopMockTelemetry;
    private scheduleReconnect;
    private lastDataTime;
    private handleData;
    sendCommand(command: any): void;
}
