import { MigrationInterface, QueryRunner } from 'typeorm';

export class CriaConversa1798233900840 implements MigrationInterface {
  name = 'CriaConversa1798233900840';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "conversa" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "imovel_id" uuid NOT NULL, "dono_id" uuid NOT NULL, "interessado_id" uuid NOT NULL, "ultimo_numero" integer NOT NULL DEFAULT '0', "ultima_mensagem_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lida_pelo_dono" integer NOT NULL DEFAULT '0', "lida_pelo_interessado" integer NOT NULL DEFAULT '0', "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_conversa_imovel_interessado" UNIQUE ("imovel_id", "interessado_id"), CONSTRAINT "CK_conversa_participantes" CHECK ("dono_id" <> "interessado_id"), CONSTRAINT "PK_279ba6bef85458955dffef458d7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_conversa_dono" ON "conversa"  ("dono_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_conversa_interessado" ON "conversa"  ("interessado_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "mensagem" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "conversa_id" uuid NOT NULL, "numero" integer NOT NULL, "autor_id" uuid NOT NULL, "texto" character varying(1000) NOT NULL, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_mensagem_numero" UNIQUE ("conversa_id", "numero"), CONSTRAINT "PK_d9d31c3c3a8a1136d07bf8733c1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_mensagem_autor" ON "mensagem"  ("autor_id", "criada_em") `,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_imovel" FOREIGN KEY ("imovel_id") REFERENCES "imovel"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_dono" FOREIGN KEY ("dono_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" ADD CONSTRAINT "FK_conversa_interessado" FOREIGN KEY ("interessado_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mensagem" ADD CONSTRAINT "FK_mensagem_conversa" FOREIGN KEY ("conversa_id") REFERENCES "conversa"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mensagem" ADD CONSTRAINT "FK_mensagem_autor" FOREIGN KEY ("autor_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "mensagem" DROP CONSTRAINT "FK_mensagem_autor"`,
    );
    await queryRunner.query(
      `ALTER TABLE "mensagem" DROP CONSTRAINT "FK_mensagem_conversa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_interessado"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_dono"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversa" DROP CONSTRAINT "FK_conversa_imovel"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_mensagem_autor"`);
    await queryRunner.query(`DROP TABLE "mensagem"`);
    await queryRunner.query(`DROP INDEX "public"."IX_conversa_interessado"`);
    await queryRunner.query(`DROP INDEX "public"."IX_conversa_dono"`);
    await queryRunner.query(`DROP TABLE "conversa"`);
  }
}
