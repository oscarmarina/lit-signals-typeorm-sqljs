import {Entity, PrimaryColumn, Column} from 'typeorm';

@Entity()
export class Organization {
  @PrimaryColumn({type: 'text'})
  id!: string;

  @Column({type: 'text'})
  name!: string;

  @Column('simple-json', {nullable: true})
  settings?: {
    allowRemoteAccess?: boolean;
    [key: string]: any;
  };
}
