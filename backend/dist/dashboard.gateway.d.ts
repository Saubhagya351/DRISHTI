import { Server, Socket } from 'socket.io';
import { EventEmitter2 } from '@nestjs/event-emitter';
export declare class DashboardGateway {
    private eventEmitter;
    server: Server;
    private readonly logger;
    constructor(eventEmitter: EventEmitter2);
    broadcastTelemetry(data: any): void;
    handleConnection(client: Socket): void;
    handleDisconnect(client: Socket): void;
    handleCommand(data: any, client: Socket): void;
}
