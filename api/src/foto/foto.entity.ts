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
  type Relation,
} from 'typeorm';
import { Imovel } from '../imovel/imovel.entity.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';

/** O arquivo fica em disco, com o id como nome. Aqui fica onde ele é usado: em um imóvel ou no perfil. */
@ObjectType()
@Entity('foto')
@Unique('UQ_foto_ordem', ['imovelId', 'ordem'])
@Index('UQ_foto_perfil', ['proprietarioId'], {
  unique: true,
  where: '"de_perfil"',
})
@Check('CK_foto_ordem', '("imovel_id" IS NULL) = ("ordem" IS NULL)')
export class Foto {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Quem enviou. Só ele pode usar a foto. */
  @Index('IX_foto_proprietario')
  @Column({ name: 'proprietario_id', type: 'uuid' })
  proprietarioId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'proprietario_id',
    foreignKeyConstraintName: 'FK_foto_proprietario',
  })
  proprietario?: Proprietario;

  /** Nulo na foto enviada que ainda não está em um imóvel, ou que foi retirada de um. */
  @Column({ name: 'imovel_id', type: 'uuid', nullable: true })
  imovelId!: string | null;

  // Relation<> evita que o import circular entre as duas entidades quebre ao carregar.
  @ManyToOne(() => Imovel, (imovel) => imovel.fotos)
  @JoinColumn({
    name: 'imovel_id',
    foreignKeyConstraintName: 'FK_foto_imovel',
  })
  imovel?: Relation<Imovel>;

  /** A menor é a capa. */
  @Column({ type: 'integer', nullable: true })
  ordem!: number | null;

  /** É a foto de perfil de quem a enviou. Cada proprietário tem no máximo uma. */
  @Column({ name: 'de_perfil', type: 'boolean', default: false })
  dePerfil!: boolean;

  @Column({ type: 'varchar', length: 10 })
  tipo!: string;

  @CreateDateColumn({ name: 'criada_em', type: 'timestamptz' })
  criadaEm!: Date;

  @Field(() => String, { description: 'Caminho na própria origem da API' })
  get url(): string {
    return `/fotos/${this.id}`;
  }
}
