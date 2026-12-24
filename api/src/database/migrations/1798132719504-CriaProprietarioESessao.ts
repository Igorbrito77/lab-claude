import { MigrationInterface, QueryRunner } from 'typeorm';

export class CriaProprietarioESessao1798132719504 implements MigrationInterface {
  name = 'CriaProprietarioESessao1798132719504';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "proprietario" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nome" character varying(120) NOT NULL, "email" character varying(254) NOT NULL, "senha_hash" text, CONSTRAINT "UQ_proprietario_email" UNIQUE ("email"), CONSTRAINT "CK_proprietario_email" CHECK ("email" = lower("email")), CONSTRAINT "PK_1b9692e43fb9184501f75222bcf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "sessao" ("token_hash" character varying(64) NOT NULL, "proprietario_id" uuid NOT NULL, "expira_em" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_sessao" PRIMARY KEY ("token_hash"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_sessao_proprietario" ON "sessao"  ("proprietario_id") `,
    );
    await queryRunner.query(`ALTER TABLE "imovel" ADD "proprietario_id" uuid`);
    // Escrito à mão: os imóveis já cadastrados passam para o Pancho (RN35 da spec 002). Ele nasce sem
    // senha, que é gravada quando a aplicação sobe. Em banco sem imóvel, nada é criado aqui.
    await queryRunner.query(
      `INSERT INTO "proprietario" ("nome", "email") SELECT 'Pancho', 'pancho@example.com' WHERE EXISTS (SELECT 1 FROM "imovel")`,
    );
    await queryRunner.query(
      `UPDATE "imovel" SET "proprietario_id" = (SELECT "id" FROM "proprietario" WHERE "email" = 'pancho@example.com')`,
    );
    await queryRunner.query(
      `ALTER TABLE "imovel" ALTER COLUMN "proprietario_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_imovel_proprietario" ON "imovel"  ("proprietario_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "imovel" ADD CONSTRAINT "FK_imovel_proprietario" FOREIGN KEY ("proprietario_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sessao" ADD CONSTRAINT "FK_sessao_proprietario" FOREIGN KEY ("proprietario_id") REFERENCES "proprietario"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessao" DROP CONSTRAINT "FK_sessao_proprietario"`,
    );
    await queryRunner.query(
      `ALTER TABLE "imovel" DROP CONSTRAINT "FK_imovel_proprietario"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_imovel_proprietario"`);
    await queryRunner.query(
      `ALTER TABLE "imovel" DROP COLUMN "proprietario_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_sessao_proprietario"`);
    await queryRunner.query(`DROP TABLE "sessao"`);
    await queryRunner.query(`DROP TABLE "proprietario"`);
  }
}
