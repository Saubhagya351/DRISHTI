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
var SerialIngestionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SerialIngestionService = void 0;
const common_1 = require("@nestjs/common");
const serialport_1 = require("serialport");
const parser_readline_1 = require("@serialport/parser-readline");
const telemetry_service_1 = require("./telemetry.service");
const dashboard_gateway_1 = require("./dashboard.gateway");
const event_emitter_1 = require("@nestjs/event-emitter");
let SerialIngestionService = SerialIngestionService_1 = class SerialIngestionService {
    telemetryService;
    dashboardGateway;
    logger = new common_1.Logger(SerialIngestionService_1.name);
    port;
    reconnectTimer;
    reconnectAttempt = 0;
    isConnecting = false;
    constructor(telemetryService, dashboardGateway) {
        this.telemetryService = telemetryService;
        this.dashboardGateway = dashboardGateway;
    }
    onModuleInit() {
        this.connectToSerial();
    }
    onModuleDestroy() {
        if (this.reconnectTimer)
            clearTimeout(this.reconnectTimer);
        if (this.port && this.port.isOpen)
            this.port.close();
    }
    handleFrontendCommand(cmd) {
        this.sendCommand(cmd);
    }
    connectToSerial() {
        if (this.isConnecting)
            return;
        this.isConnecting = true;
        const portPath = process.env.SERIAL_PORT || 'COM3';
        const baudRate = parseInt(process.env.BAUD_RATE || '115200') || 115200;
        this.logger.log(`Attempting to connect to serial port ${portPath} at ${baudRate} baud...`);
        try {
            this.port = new serialport_1.SerialPort({ path: portPath, baudRate, autoOpen: false });
            this.port.open((err) => {
                this.isConnecting = false;
                if (err) {
                    this.logger.error(`Error opening port: ${err.message}`);
                    this.logger.log(`Starting MOCK telemetry generator so UI can be tested without hardware.`);
                    this.startMockTelemetry();
                    this.scheduleReconnect();
                    return;
                }
            });
            const parser = this.port.pipe(new parser_readline_1.ReadlineParser({ delimiter: '\n' }));
            this.port.on('open', () => {
                this.logger.log(`Connected to Tower Unit on ${portPath}. Waiting for data...`);
                this.reconnectAttempt = 0;
                setTimeout(() => {
                    if (this.mockTimer === null && this.lastDataTime === 0) {
                        this.logger.log('No real data received. Starting MOCK telemetry generator...');
                        this.startMockTelemetry();
                    }
                }, 3000);
            });
            this.port.on('close', () => {
                this.logger.warn(`Serial port closed. Reconnecting...`);
                this.isConnecting = false;
                this.scheduleReconnect();
            });
            this.port.on('error', (err) => {
                this.logger.error(`Serial Port Error: ${err.message}`);
                this.isConnecting = false;
                if (!this.port.isOpen) {
                    this.scheduleReconnect();
                }
            });
            parser.on('data', (data) => this.handleData(data));
        }
        catch (error) {
            this.isConnecting = false;
            this.logger.error(`Failed to initialize serial port: ${error.message}`);
            this.startMockTelemetry();
            this.scheduleReconnect();
        }
    }
    mockTimer = null;
    mockState = {
        spd: 150,
        dir: 0,
        us: 300,
        pwm: 100
    };
    startMockTelemetry() {
        if (this.mockTimer)
            return;
        this.mockTimer = setInterval(() => {
            this.mockState.spd = Math.max(0, Math.min(300, this.mockState.spd + (Math.random() * 10 - 5)));
            this.mockState.us = Math.max(10, Math.min(1000, this.mockState.us + (Math.random() * 20 - 10)));
            const mockData = {
                t: Date.now(),
                alert: this.mockState.us < 100 ? 3 : this.mockState.us < 200 ? 2 : this.mockState.us < 300 ? 1 : 0,
                ttc: this.mockState.us < 300 ? (this.mockState.us / this.mockState.spd) * 1000 : 65535,
                dist: this.mockState.us,
                same_track: true,
                a: {
                    on: true,
                    mode: 0,
                    spd: this.mockState.spd,
                    pwm: this.mockState.pwm,
                    us: this.mockState.us,
                    dir: this.mockState.dir,
                    trk: 1,
                    pos: 1000,
                    pkt: 100,
                    loss: 0
                },
                b: {
                    on: true,
                    mode: 1,
                    spd: 0,
                    pwm: 0,
                    us: 800,
                    dir: -1,
                    trk: 1,
                    pos: 2000,
                    pkt: 100,
                    loss: 0
                }
            };
            this.dashboardGateway.broadcastTelemetry(mockData);
        }, 100);
    }
    stopMockTelemetry() {
        if (this.mockTimer) {
            clearInterval(this.mockTimer);
            this.mockTimer = null;
        }
    }
    scheduleReconnect() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }
        this.reconnectAttempt++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempt - 1), 10000);
        this.logger.log(`Scheduling reconnect attempt ${this.reconnectAttempt} in ${delay}ms`);
        this.reconnectTimer = setTimeout(() => {
            this.connectToSerial();
        }, delay);
    }
    lastDataTime = 0;
    async handleData(data) {
        this.lastDataTime = Date.now();
        if (this.mockTimer) {
            this.logger.log('Real data received! Stopping mock generator.');
            this.stopMockTelemetry();
        }
        try {
            const parsed = JSON.parse(data.trim());
            if (parsed.status) {
                this.logger.log(`Tower Status: ${parsed.status}`);
                return;
            }
            if (parsed.t) {
                this.dashboardGateway.broadcastTelemetry(parsed);
                await this.telemetryService.saveIncomingData(parsed);
            }
        }
        catch (e) {
            this.logger.debug(`Non-JSON Serial Data: ${data.trim()}`);
        }
    }
    sendCommand(command) {
        if (this.port && this.port.isOpen) {
            this.port.write(JSON.stringify(command) + '\n');
        }
    }
};
exports.SerialIngestionService = SerialIngestionService;
__decorate([
    (0, event_emitter_1.OnEvent)('frontend_command'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SerialIngestionService.prototype, "handleFrontendCommand", null);
exports.SerialIngestionService = SerialIngestionService = SerialIngestionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [telemetry_service_1.TelemetryService,
        dashboard_gateway_1.DashboardGateway])
], SerialIngestionService);
//# sourceMappingURL=serial.service.js.map