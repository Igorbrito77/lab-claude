import { MigrationInterface, QueryRunner } from 'typeorm';

export class MarcaInteresseLido1798137712587 implements MigrationInterface {
  name = 'MarcaInteresseLido1798137712587';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "interesse" ADD "lido_em" TIMESTAMP WITH TIME ZONE`,
    );
    // Os interesses anteriores às notificações entram como lidos (RN15 da spec 003).
    await queryRunner.query(`UPDATE "interesse" SET "lido_em" = now()`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "interesse" DROP COLUMN "lido_em"`);
  }
}
