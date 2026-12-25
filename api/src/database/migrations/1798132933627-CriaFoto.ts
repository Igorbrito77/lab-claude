import { MigrationInterface, QueryRunner } from 'typeorm';

export class CriaFoto1798132933627 implements MigrationInterface {
  name = 'CriaFoto1798132933627';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "foto" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "proprietario_id" uuid NOT NULL, "imovel_id" uuid, "ordem" integer, "tipo" character varying(10) NOT NULL, "criada_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_foto_ordem" UNIQUE ("imovel_id", "ordem"), CONSTRAINT "CK_foto_ordem" CHECK (("imovel_id" IS NULL) = ("ordem" IS NULL)), CONSTRAINT "PK_2496ab6b734626c5adcd6c0a37f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_foto_proprietario" ON "foto"  ("proprietario_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "foto" ADD CONSTRAINT "FK_foto_proprietario" FOREIGN KEY ("proprietario_id") REFERENCES "proprietario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "foto" ADD CONSTRAINT "FK_foto_imovel" FOREIGN KEY ("imovel_id") REFERENCES "imovel"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "foto" DROP CONSTRAINT "FK_foto_imovel"`,
    );
    await queryRunner.query(
      `ALTER TABLE "foto" DROP CONSTRAINT "FK_foto_proprietario"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_foto_proprietario"`);
    await queryRunner.query(`DROP TABLE "foto"`);
  }
}
