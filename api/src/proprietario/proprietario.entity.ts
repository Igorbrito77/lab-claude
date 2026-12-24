import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@ObjectType()
@Entity('proprietario')
@Unique('UQ_proprietario_email', ['email'])
@Check('CK_proprietario_email', '"email" = lower("email")')
export class Proprietario {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Field(() => String)
  @Column({ type: 'varchar', length: 120 })
  nome!: string;

  /** Sempre em minúsculas. */
  @Column({ type: 'varchar', length: 254 })
  email!: string;

  /**
   * Resultado de gerarHash. Nulo é quem ainda não tem acesso. Uso interno: não expor na API, e só vem
   * do banco quando pedido explicitamente.
   */
  @Column({ name: 'senha_hash', type: 'text', nullable: true, select: false })
  senhaHash?: string | null;
}
