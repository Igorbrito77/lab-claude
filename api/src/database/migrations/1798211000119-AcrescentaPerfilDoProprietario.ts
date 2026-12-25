import { MigrationInterface, QueryRunner } from 'typeorm';

export class AcrescentaPerfilDoProprietario1798211000119 implements MigrationInterface {
  name = 'AcrescentaPerfilDoProprietario1798211000119';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "proprietario" ADD "telefone" character varying(11)`,
    );
    await queryRunner.query(
      `ALTER TABLE "proprietario" ADD "apresentacao" character varying(1000)`,
    );
    await queryRunner.query(
      `ALTER TABLE "foto" ADD "de_perfil" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_foto_perfil" ON "foto"  ("proprietario_id") WHERE "de_perfil"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_foto_perfil"`);
    await queryRunner.query(`ALTER TABLE "foto" DROP COLUMN "de_perfil"`);
    await queryRunner.query(
      `ALTER TABLE "proprietario" DROP COLUMN "apresentacao"`,
    );
    await queryRunner.query(
      `ALTER TABLE "proprietario" DROP COLUMN "telefone"`,
    );
  }
}
