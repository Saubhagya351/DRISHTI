import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class DashboardGateway {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(DashboardGateway.name);

  constructor(private eventEmitter: EventEmitter2) {}

  // This is called by SerialIngestionService
  broadcastTelemetry(data: any) {
    this.server.emit('telemetry', data);
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('command')
  handleCommand(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    this.logger.log(`Command received from frontend: ${JSON.stringify(data)}`);
    this.eventEmitter.emit('frontend_command', data);
  }
}
