import {Entity, PrimaryColumn, Column, ManyToOne, JoinColumn} from 'typeorm';
import {Organization} from './Organization.js';

export type UserRole = 'specialist' | 'admin' | 'client';

@Entity()
export class User {
  @PrimaryColumn({type: 'text'})
  id!: string;

  @Column({type: 'text'})
  email!: string;

  @Column({type: 'text'})
  name!: string;

  @Column({type: 'text'})
  role!: UserRole;

  @Column({type: 'text', nullable: true})
  organizationId?: string;

  @ManyToOne(() => Organization)
  @JoinColumn({name: 'organizationId'})
  organization?: Organization;
}
