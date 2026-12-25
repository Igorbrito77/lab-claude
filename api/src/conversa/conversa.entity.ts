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
import type { Mensagem } from './mensagem.entity.js';

/**
 * Troca de mensagens entre o dono de um imóvel e um interessado. Nunca é apagada. Os dois ficam gravados
 * aqui, e só eles a leem: quem confere isso é `participando`, no ConversaService.
 */
@Entity('conversa')
@Unique('UQ_conversa_imovel_interessado', ['imovelId', 'interessadoId'])
@Check('CK_conversa_participantes', '"dono_id" <> "interessado_id"')
export class Conversa {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // A restrição única já serve de índice para esta coluna.
  @Column({ name: 'imovel_id', type: 'uuid' })
  imovelId!: string;

  @ManyToOne(() => Imovel, { nullable: false })
  @JoinColumn({
    name: 'imovel_id',
    foreignKeyConstraintName: 'FK_conversa_imovel',
  })
  imovel?: Imovel;

  @Index('IX_conversa_dono')
  @Column({ name: 'dono_id', type: 'uuid' })
  donoId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'dono_id',
    foreignKeyConstraintName: 'FK_conversa_dono',
  })
  dono?: Proprietario;

  /** Quem começou. */
  @Index('IX_conversa_interessado')
  @Column({ name: 'interessado_id', type: 'uuid' })
  interessadoId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'interessado_id',
    foreignKeyConstraintName: 'FK_conversa_interessado',
  })
  interessado?: Proprietario;

  /** Número da última mensagem, que é também quantas existem. */
  @Column({ name: 'ultimo_numero', type: 'integer', default: 0 })
  ultimoNumero!: number;

  @Column({
    name: 'ultima_mensagem_em',
    type: 'timestamptz',
    default: () => 'now()',
  })
  ultimaMensagemEm!: Date;

  /** Até que número o dono leu. Só aumenta. */
  @Column({ name: 'lida_pelo_dono', type: 'integer', default: 0 })
  lidaPeloDono!: number;

  /** Até que número o interessado leu. Só aumenta. */
  @Column({ name: 'lida_pelo_interessado', type: 'integer', default: 0 })
  lidaPeloInteressado!: number;

  @CreateDateColumn({ name: 'criada_em', type: 'timestamptz' })
  criadaEm!: Date;

  /** Não é coluna: é a mensagem de `ultimoNumero`, e só vem quando a consulta pede. */
  ultima?: Mensagem;
}
