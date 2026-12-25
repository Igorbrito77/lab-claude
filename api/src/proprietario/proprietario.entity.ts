import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export const UQ_PROPRIETARIO_EMAIL = 'UQ_proprietario_email';

/**
 * Na API, é só quem está logado: id e nome. O que o dono vê do próprio perfil está em Perfil, e o que
 * qualquer pessoa vê, em PerfilPublico. Não acrescente @Field aqui.
 */
@ObjectType()
@Entity('proprietario')
@Unique(UQ_PROPRIETARIO_EMAIL, ['email'])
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

  /** Só dígitos, com DDD. */
  @Column({ type: 'varchar', length: 11, nullable: true })
  telefone!: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  apresentacao!: string | null;

  /**
   * Resultado de gerarHash. Nulo é quem ainda não tem acesso. Uso interno: não expor na API, e só vem
   * do banco quando pedido explicitamente.
   */
  @Column({ name: 'senha_hash', type: 'text', nullable: true, select: false })
  senhaHash?: string | null;
}
