import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

@Entity('collision_events')
export class CollisionEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  alert_level: number; // 0=OK, 1=CAUTION, 2=DANGER, 3=EMERGENCY

  @Column({ type: 'int' })
  distance_mm: number;

  @Column({ type: 'int', nullable: true })
  time_to_collision_ms: number;

  @Column({ type: 'boolean' })
  same_track: boolean;

  @CreateDateColumn()
  timestamp: Date;
}
