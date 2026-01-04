import {Entity, PrimaryColumn, Column, ManyToOne, JoinColumn} from 'typeorm';
import {Patient} from './Patient.js';

@Entity()
export class Task {
  @PrimaryColumn({type: 'text'})
  id!: string;

  @Column({type: 'text'})
  patientId!: string;

  @ManyToOne(() => Patient)
  @JoinColumn({name: 'patientId'})
  patient?: Patient;

  @Column({type: 'text'})
  title!: string;

  @Column({type: 'boolean'})
  completed!: boolean;

  @Column({type: 'text', nullable: true})
  dueDate?: string;

  @Column('bigint', {
    transformer: {to: (value: number) => value, from: (value: string) => parseInt(value, 10)},
  })
  createdAt!: number;
}
