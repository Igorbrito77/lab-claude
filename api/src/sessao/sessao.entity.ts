import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Proprietario } from '../proprietario/proprietario.entity.js';

/** Um login em vigor. O token só existe no cookie do navegador; aqui fica o hash dele. */
@Entity('sessao')
export class Sessao {
  @PrimaryColumn({
    name: 'token_hash',
    type: 'varchar',
    length: 64,
    primaryKeyConstraintName: 'PK_sessao',
  })
  tokenHash!: string;

  @Index('IX_sessao_proprietario')
  @Column({ name: 'proprietario_id', type: 'uuid' })
  proprietarioId!: string;

  @ManyToOne(() => Proprietario, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'proprietario_id',
    foreignKeyConstraintName: 'FK_sessao_proprietario',
  })
  proprietario!: Proprietario;

  @Column({ name: 'expira_em', type: 'timestamptz' })
  expiraEm!: Date;
}
