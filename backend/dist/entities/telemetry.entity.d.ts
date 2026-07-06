import { Train } from './train.entity';
export declare class Telemetry {
    id: string;
    train: Train;
    trainId: string;
    speed_cm_s: number;
    direction: number;
    distance_cm: number;
    track_state: number;
    motor_pwm: number;
    battery_voltage_v: number;
    acceleration_cms2: number;
    ttc_seconds: number;
    timestamp: Date;
}
