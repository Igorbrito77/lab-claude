import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A conversa passa a ser entre duas contas, sem imóvel. Quem conversava sobre vários imóveis com a mesma
 * pessoa fica com uma conversa só, com todas as mensagens na ordem em que foram enviadas.
 */
export class LiberaConversaDoImovel1798562339930 implements MigrationInterface {
  name = 'LiberaConversaDoImovel1798562339930';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD "primeira_id" uuid, ADD "segunda_id" uuid, ADD "lida_pela_primeira" integer NOT NULL DEFAULT '0', ADD "lida_pela_segunda" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(`
      UPDATE "conversa" SET
        "primeira_id" = LEAST("dono_id", "interessado_id"),
        "segunda_id" = GREATEST("dono_id", "interessado_id"),
        "lida_pela_primeira" = CASE WHEN "dono_id" < "interessado_id" THEN "lida_pelo_dono" ELSE "lida_pelo_interessado" END,
        "lida_pela_segunda" = CASE WHEN "dono_id" < "interessado_id" THEN "lida_pelo_interessado" ELSE "lida_pelo_dono" END
    `);
    await this.unirRepetidas(queryRunner);

    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_imovel"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_dono"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_interessado"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_conversa_dono"`);
    await queryRunner.query(`DROP INDEX "public"."IX_conversa_interessado"`);
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "CK_conversa_participantes"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "UQ_conversa_imovel_interessado"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP COLUMN "imovel_id", DROP COLUMN "dono_id", DROP COLUMN "interessado_id", DROP COLUMN "lida_pelo_dono", DROP COLUMN "lida_pelo_interessado"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ALTER COLUMN "primeira_id" SET NOT NULL, ALTER COLUMN "segunda_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_conversa_segunda" ON "conversa"  ("segunda_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "CK_conversa_contas" CHECK ("primeira_id" < "segunda_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "UQ_conversa_contas" UNIQUE ("primeira_id", "segunda_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_primeira" FOREIGN KEY ("primeira_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_segunda" FOREIGN KEY ("segunda_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`ALTER TABLE "interesse" ADD "conta_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "interesse" ADD CONSTRAINT "FK_interesse_conta" FOREIGN KEY ("conta_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  /** Só desfaz a estrutura: com alguma conversa gravada, falha, porque o imóvel dela não existe mais. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD "imovel_id" uuid NOT NULL, ADD "dono_id" uuid NOT NULL, ADD "interessado_id" uuid NOT NULL, ADD "lida_pelo_dono" integer NOT NULL DEFAULT '0', ADD "lida_pelo_interessado" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "interesse" DROP CONSTRAINT "FK_interesse_conta"`,
    );
    await queryRunner.query(`ALTER TABLE "interesse" DROP COLUMN "conta_id"`);
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_segunda"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_primeira"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "UQ_conversa_contas"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "CK_conversa_contas"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_conversa_segunda"`);
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP COLUMN "primeira_id", DROP COLUMN "segunda_id", DROP COLUMN "lida_pela_primeira", DROP COLUMN "lida_pela_segunda"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "UQ_conversa_imovel_interessado" UNIQUE ("imovel_id", "interessado_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "CK_conversa_participantes" CHECK ("dono_id" <> "interessado_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_conversa_interessado" ON "conversa"  ("interessado_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_conversa_dono" ON "conversa"  ("dono_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_interessado" FOREIGN KEY ("interessado_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_dono" FOREIGN KEY ("dono_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_imovel" FOREIGN KEY ("imovel_id") REFERENCES "imovel"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  /**
   * Leva as mensagens de cada par para a conversa mais antiga dele e as numera de novo. Nenhuma mensagem se
   * perde: só somem as conversas que ficaram vazias.
   */
  private async unirRepetidas(queryRunner: QueryRunner): Promise<void> {
    // A data é a do início da transação, e uma mensagem pode ter data anterior à da que veio antes dela. O
    // máximo até ali mantém a ordem de cada conversa.
    await queryRunner.query(`
      CREATE TEMPORARY TABLE "juncao" AS
      WITH "datada" AS (
        SELECT m."id", m."conversa_id", m."numero", m."autor_id",
          c."primeira_id", c."segunda_id", c."lida_pela_primeira", c."lida_pela_segunda",
          first_value(c."id") OVER (
            PARTITION BY c."primeira_id", c."segunda_id" ORDER BY c."criada_em", c."id"
          ) AS "destino_id",
          max(m."criada_em") OVER (PARTITION BY m."conversa_id" ORDER BY m."numero") AS "enviada_em"
        FROM "mensagem" m JOIN "conversa" c ON c."id" = m."conversa_id"
      )
      SELECT "id", "destino_id", "enviada_em",
        row_number() OVER (
          PARTITION BY "destino_id" ORDER BY "enviada_em", "conversa_id", "numero"
        )::int AS "numero",
        "autor_id" <> "primeira_id" AND "numero" > "lida_pela_primeira" AS "falta_a_primeira",
        "autor_id" <> "segunda_id" AND "numero" > "lida_pela_segunda" AS "falta_a_segunda"
      FROM "datada"
    `);
    await queryRunner.query(
      `ALTER TABLE "mensagem" DROP CONSTRAINT "UQ_mensagem_numero"`,
    );
    await queryRunner.query(`
      UPDATE "mensagem" m SET "conversa_id" = j."destino_id", "numero" = j."numero"
      FROM "juncao" j WHERE j."id" = m."id"
    `);
    await queryRunner.query(
      `ALTER TABLE "mensagem" ADD CONSTRAINT "UQ_mensagem_numero" UNIQUE ("conversa_id", "numero")`,
    );
    // Cada conta leu até antes da primeira que ainda não viu. Assim nenhuma não lida passa por lida.
    await queryRunner.query(`
      UPDATE "conversa" c SET
        "ultimo_numero" = t."total",
        "ultima_mensagem_em" = t."enviada_em",
        "lida_pela_primeira" = COALESCE(t."falta_a_primeira" - 1, t."total"),
        "lida_pela_segunda" = COALESCE(t."falta_a_segunda" - 1, t."total")
      FROM (
        SELECT "destino_id", max("numero") AS "total", max("enviada_em") AS "enviada_em",
          min("numero") FILTER (WHERE "falta_a_primeira") AS "falta_a_primeira",
          min("numero") FILTER (WHERE "falta_a_segunda") AS "falta_a_segunda"
        FROM "juncao" GROUP BY "destino_id"
      ) t
      WHERE t."destino_id" = c."id"
    `);
    await queryRunner.query(
      `DELETE FROM "conversa" c WHERE NOT EXISTS (SELECT 1 FROM "mensagem" m WHERE m."conversa_id" = c."id")`,
    );
    await queryRunner.query(`DROP TABLE "juncao"`);
  }
}
