import { MigrationInterface, QueryRunner } from 'typeorm';

export class ImpedeInteresseRepetido1798135782263 implements MigrationInterface {
  name = 'ImpedeInteresseRepetido1798135782263';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Interesse nunca é apagado (RN27): se já houver e-mail repetido em um imóvel, a migration falha
    // e nada muda, em vez de escolher qual manter.
    await queryRunner.query(
      `UPDATE "interesse" SET "email" = lower("email") WHERE "email" <> lower("email")`,
    );
    await queryRunner.query(
      `ALTER TABLE "interesse" ADD CONSTRAINT "CK_interesse_email" CHECK ("email" = lower("email"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "interesse" ADD CONSTRAINT "UQ_interesse_imovel_email" UNIQUE ("imovel_id", "email")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "interesse" DROP CONSTRAINT "UQ_interesse_imovel_email"`,
    );
    await queryRunner.query(
      `ALTER TABLE "interesse" DROP CONSTRAINT "CK_interesse_email"`,
    );
  }
}
