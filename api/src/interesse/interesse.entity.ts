import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';

/** Dados que alguém deixou para alugar um imóvel. Nunca é apagado, e só o dono do imóvel consulta. */
@ObjectType('Candidato', { description: 'Quem demonstrou interesse no imóvel' })
@Entity('interesse')
export class Interesse {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('IX_interesse_imovel')
  @Column({ name: 'imovel_id', type: 'uuid' })
  imovelId!: string;

  @ManyToOne(() => Imovel, { nullable: false })
  @JoinColumn({
    name: 'imovel_id',
    foreignKeyConstraintName: 'FK_interesse_imovel',
  })
  imovel?: Imovel;

  @Field(() => String)
  @Column({ type: 'varchar', length: 120 })
  nome!: string;

  @Field(() => String, { description: 'DDD e número, só dígitos' })
  @Column({ type: 'varchar', length: 11 })
  telefone!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 254 })
  email!: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 1000, nullable: true })
  mensagem!: string | null;

  @Field(() => Date)
  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm!: Date;
}
