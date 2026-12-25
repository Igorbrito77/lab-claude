import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Foto } from '../foto/foto.entity.js';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { TipoImovel } from './tipo-imovel.enum.js';

export const UQ_ENDERECO_CHAVE = 'UQ_imovel_endereco_chave';

@ObjectType()
@Entity('imovel')
@Unique(UQ_ENDERECO_CHAVE, ['enderecoChave'])
@Check('CK_imovel_valor_aluguel', '"valor_aluguel" > 0')
@Check('CK_imovel_quartos', '"quartos" >= 0')
@Check('CK_imovel_area_m2', '"area_m2" > 0')
export class Imovel {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('IX_imovel_proprietario')
  @Column({ name: 'proprietario_id', type: 'uuid' })
  proprietarioId!: string;

  @ManyToOne(() => Proprietario, { nullable: false })
  @JoinColumn({
    name: 'proprietario_id',
    foreignKeyConstraintName: 'FK_imovel_proprietario',
  })
  proprietario?: Proprietario;

  @Field(() => TipoImovel)
  @Column({ type: 'enum', enum: TipoImovel, enumName: 'tipo_imovel' })
  tipo!: TipoImovel;

  /** Só os 8 dígitos. */
  @Field(() => String, { description: '8 dígitos, sem hífen' })
  @Column({ type: 'varchar', length: 8 })
  cep!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 150 })
  logradouro!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 10 })
  numero!: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 60, nullable: true })
  complemento!: string | null;

  @Field(() => String)
  @Column({ type: 'varchar', length: 80 })
  bairro!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 80 })
  cidade!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 2 })
  uf!: string;

  /** Texto, como o Postgres devolve. Dinheiro nunca vira number. */
  @Field(() => String, {
    description: 'Decimal em texto, com ponto: "1234.10"',
  })
  @Column({ name: 'valor_aluguel', type: 'numeric', precision: 12, scale: 2 })
  valorAluguel!: string;

  @Field(() => Int, { nullable: true })
  @Column({ type: 'integer', nullable: true })
  quartos!: number | null;

  @Field(() => String, {
    nullable: true,
    description: 'Decimal em texto, com ponto: "72.50"',
  })
  @Column({
    name: 'area_m2',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  areaM2!: string | null;

  @Field(() => String, { nullable: true })
  @Column({ type: 'varchar', length: 1000, nullable: true })
  descricao!: string | null;

  @Field(() => Boolean)
  @Column({ type: 'boolean', default: true })
  ativo!: boolean;

  @Field(() => [Foto], {
    description: 'Na ordem da galeria: a primeira é a capa',
  })
  @OneToMany(() => Foto, (foto) => foto.imovel)
  fotos!: Foto[];

  /** Resultado de montarEnderecoChave. Uso interno: não expor na API. */
  @Column({ name: 'endereco_chave', type: 'text' })
  enderecoChave!: string;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm!: Date;
}
