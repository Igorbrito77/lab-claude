import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';

export const UQ_IMOVEL_EMAIL = 'UQ_interesse_imovel_email';

/** Dados que alguém deixou para alugar um imóvel. Nunca é apagado, e só o dono do imóvel consulta. */
@ObjectType('Candidato', { description: 'Quem demonstrou interesse no imóvel' })
@Entity('interesse')
@Unique(UQ_IMOVEL_EMAIL, ['imovelId', 'email'])
@Check('CK_interesse_email', '"email" = lower("email")')
export class Interesse {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('IX_interesse_imovel')
  @Column({ name: 'imovel_id', type: 'uuid' })
  imovelId!: string;

  /** Só vem preenchido em `listar`, que é a única consulta que o expõe. O mesmo vale para `novo`. */
  @Field(() => Imovel, { description: 'Vem também quando está inativo' })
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

  /** Sempre em minúsculas. */
  @Field(() => String)
  @Column({ type: 'varchar', length: 254 })
  email!: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 1000, nullable: true })
  mensagem!: string | null;

  @Field(() => Date)
  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm!: Date;

  /** Quando o dono viu o candidato. Nulo é notificação não lida. A API expõe só se é novo. */
  @Column({ name: 'lido_em', type: 'timestamptz', nullable: true })
  lidoEm!: Date | null;

  /**
   * De quem enviou o pedido com login. Nulo é quem o enviou sem, mesmo que exista uma conta com o e-mail
   * digitado: ele não é confirmado, e ligar por ele abriria a conversa com a pessoa errada.
   */
  @Column({ name: 'conta_id', type: 'uuid', nullable: true })
  contaId!: string | null;

  @ManyToOne(() => Proprietario, { nullable: true })
  @JoinColumn({
    name: 'conta_id',
    foreignKeyConstraintName: 'FK_interesse_conta',
  })
  conta?: Proprietario | null;

  /** Não é coluna: depende da visita em que a lista foi pedida. */
  @Field(() => Boolean, {
    description: 'Se o dono ainda não o tinha visto quando a visita começou',
  })
  novo?: boolean;
}
