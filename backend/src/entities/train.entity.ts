import { Entity, Column, PrimaryColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('trains')
export class Train {
  @PrimaryColumn()
  id: string; // 'A' or 'B'

  @Column({ type: 'varchar', default: 'online' })
  status: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
