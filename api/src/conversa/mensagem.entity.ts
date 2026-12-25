import { Field, Int, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { Conversa } from './conversa.entity.js';

export const TAMANHO_DA_MENSAGEM = 1000;

/** Nunca é alterada nem apagada. */
@ObjectType()
@Entity('mensagem')
@Unique('UQ_mensagem_numero', ['conversaId', 'numero'])
// Para o limite por minuto, conferido a cada envio.
@Index('IX_mensagem_autor', ['autorId', 'criadaEm'])
export class Mensagem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'conversa_id', type: 'uuid' })
  conversaId!: string;

  @ManyToOne(() => Conversa, { nullable: false })
  @JoinColumn({
    name: 'conversa_id',
    foreignKeyConstraintName: 'FK_mensagem_conversa',
  })
  conversa?: Conversa;

  /**
   * É por ele, e não pela data, que se pede o que veio depois: a data é a do início da transação, e uma
   * que começou antes pode terminar depois, quando quem lê já passou dela.
   */
  @Field(() => Int, {
    description: 'Ordem na conversa: 1, 2, 3, sem pular nenhum',
  })
  @Column({ type: 'integer' })
  numero!: number;

  @Column({ name: 'autor_id', type: 'uuid' })
  autorId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'autor_id',
    foreignKeyConstraintName: 'FK_mensagem_autor',
  })
  autor?: Proprietario;

  @Field(() => String)
  @Column({ type: 'varchar', length: TAMANHO_DA_MENSAGEM })
  texto!: string;

  @Field(() => Date)
  @CreateDateColumn({ name: 'criada_em', type: 'timestamptz' })
  criadaEm!: Date;

  /** Não é coluna: depende de quem consulta. */
  @Field(() => Boolean, { description: 'Se quem consulta é quem a enviou' })
  minha!: boolean;
}
