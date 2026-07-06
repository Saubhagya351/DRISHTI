import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Train } from './train.entity';

@Entity('telemetry')
export class Telemetry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Train)
  @JoinColumn({ name: 'train_id' })
  train: Train;

  @Column({ name: 'train_id' })
  trainId: string;

  @Column({ type: 'int' })
  speed_cm_s: number;

  @Column({ type: 'int' })
  direction: number;

  @Column({ type: 'int' })
  distance_cm: number;

  @Column({ type: 'int' })
  track_state: number;

  @Column({ type: 'int' })
  motor_pwm: number;

  @Column({ type: 'float' })
  battery_voltage_v: number;

  @Column({ type: 'float' })
  acceleration_cms2: number;

  @Column({ type: 'float', nullable: true })
  ttc_seconds: number;

  @CreateDateColumn()
  timestamp: Date;
}
