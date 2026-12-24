import { MigrationInterface, QueryRunner } from 'typeorm';

export class CriaInteresse1798133131580 implements MigrationInterface {
  name = 'CriaInteresse1798133131580';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "interesse" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "imovel_id" uuid NOT NULL, "nome" character varying(120) NOT NULL, "telefone" character varying(11) NOT NULL, "email" character varying(254) NOT NULL, "mensagem" character varying(1000), "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1e25994b56f92ed9139bf2d0187" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_interesse_imovel" ON "interesse"  ("imovel_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "interesse" ADD CONSTRAINT "FK_interesse_imovel" FOREIGN KEY ("imovel_id") REFERENCES "imovel"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "interesse" DROP CONSTRAINT "FK_interesse_imovel"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IX_interesse_imovel"`);
    await queryRunner.query(`DROP TABLE "interesse"`);
  }
}
