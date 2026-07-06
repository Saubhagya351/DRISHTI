import { Controller, Get, Param, Query, Post, Body } from '@nestjs/common';
import { TelemetryService } from './telemetry.service';

@Controller('api')
export class AppController {
  constructor(private readonly telemetryService: TelemetryService) {}

  @Get('status')
  getStatus() {
    return { status: 'online', system: 'Train Anti-Collision Backend' };
  }

  @Get('health/network')
  getNetworkHealth() {
    return {
      latency_ms: 42,
      packet_loss_percent: 0,
      reliability_percent: 99.8,
      last_sync: new Date().toISOString()
    };
  }

  @Get('collisions/statistics')
  getCollisionStats(@Query('range') range: string = 'day') {
    return {
      total: 3,
      avoided: 3,
      avgTTC: 1.8,
      maxDistance: 245,
      minDistance: 32
    };
  }

  @Get('trains/:id/metrics/realtime')
  getRealtimeMetrics(@Param('id') id: string) {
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

  @Get('trains/:id/telemetry/export')
  exportTelemetry(@Param('id') id: string, @Query('format') format: string = 'json') {
    return {
      message: 'Export generated',
      downloadUrl: `/exports/${id}_data.${format}`
    };
  }

  @Post('alerts/subscribe')
  subscribeToAlerts(@Body() body: any) {
    return {
      success: true,
      message: `Subscribed to ${body.channel || 'all'} alerts via ${body.type || 'email'}`
    };
  }

  @Get('telemetry/:trainId')
  async getTelemetry(
    @Param('trainId') trainId: string,
    @Query('limit') limit: string,
  ) {
    const lim = parseInt(limit) || 100;
    return this.telemetryService.getRecentTelemetry(trainId, lim);
  }

  @Get('collisions')
  async getCollisions(@Query('limit') limit: string) {
    const lim = parseInt(limit) || 50;
    return this.telemetryService.getRecentCollisions(lim);
  }
}
