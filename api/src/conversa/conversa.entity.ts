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
import { Proprietario } from '../proprietario/proprietario.entity.js';
import type { Mensagem } from './mensagem.entity.js';

/**
 * Troca de mensagens entre duas contas, sem imóvel. Nunca é apagada. Só as duas a leem: quem confere isso é
 * `participando`, no ConversaService. A primeira é sempre a de menor id, para o par ser um só, não importa
 * quem começou.
 */
@Entity('conversa')
@Unique('UQ_conversa_contas', ['primeiraId', 'segundaId'])
@Check('CK_conversa_contas', '"primeira_id" < "segunda_id"')
export class Conversa {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // A restrição única já serve de índice para esta coluna.
  @Column({ name: 'primeira_id', type: 'uuid' })
  primeiraId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'primeira_id',
    foreignKeyConstraintName: 'FK_conversa_primeira',
  })
  primeira?: Proprietario;

  @Index('IX_conversa_segunda')
  @Column({ name: 'segunda_id', type: 'uuid' })
  segundaId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'segunda_id',
    foreignKeyConstraintName: 'FK_conversa_segunda',
  })
  segunda?: Proprietario;

  /** Número da última mensagem, que é também quantas existem. */
  @Column({ name: 'ultimo_numero', type: 'integer', default: 0 })
  ultimoNumero!: number;

  @Column({
    name: 'ultima_mensagem_em',
    type: 'timestamptz',
    default: () => 'now()',
  })
  ultimaMensagemEm!: Date;

  /** Até que número a primeira conta leu. Só aumenta. */
  @Column({ name: 'lida_pela_primeira', type: 'integer', default: 0 })
  lidaPelaPrimeira!: number;

  /** Até que número a segunda conta leu. Só aumenta. */
  @Column({ name: 'lida_pela_segunda', type: 'integer', default: 0 })
  lidaPelaSegunda!: number;

  @CreateDateColumn({ name: 'criada_em', type: 'timestamptz' })
  criadaEm!: Date;

  /** Não é coluna: é a mensagem de `ultimoNumero`, e só vem quando a consulta pede. */
  ultima?: Mensagem;
}
