import {Entity, PrimaryColumn, Column} from 'typeorm';

export type PatientStatus = 'active' | 'archived';

@Entity()
export class Patient {
  @PrimaryColumn({type: 'text'})
  id!: string;

  @Column({type: 'text'})
  name!: string;

  @Column({type: 'integer'})
  age!: number;

  @Column({type: 'text'})
  condition!: string;

  @Column({type: 'text'})
  status!: PatientStatus;

  @Column({type: 'text', nullable: true})
  assignedToId?: string;
}
