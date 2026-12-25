import { MigrationInterface, QueryRunner } from 'typeorm';

export class CriaImovel1798059988130 implements MigrationInterface {
  name = 'CriaImovel1798059988130';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."tipo_imovel" AS ENUM('CASA', 'APARTAMENTO', 'SALA_COMERCIAL', 'TERRENO')`,
    );
    await queryRunner.query(
      `CREATE TABLE "imovel" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tipo" "public"."tipo_imovel" NOT NULL, "cep" character varying(8) NOT NULL, "logradouro" character varying(150) NOT NULL, "numero" character varying(10) NOT NULL, "complemento" character varying(60), "bairro" character varying(80) NOT NULL, "cidade" character varying(80) NOT NULL, "uf" character varying(2) NOT NULL, "valor_aluguel" numeric(12,2) NOT NULL, "quartos" integer, "area_m2" numeric(10,2), "descricao" character varying(1000), "ativo" boolean NOT NULL DEFAULT true, "endereco_chave" text NOT NULL, "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_imovel_endereco_chave" UNIQUE ("endereco_chave"), CONSTRAINT "CK_imovel_area_m2" CHECK ("area_m2" > 0), CONSTRAINT "CK_imovel_quartos" CHECK ("quartos" >= 0), CONSTRAINT "CK_imovel_valor_aluguel" CHECK ("valor_aluguel" > 0), CONSTRAINT "PK_699a277b17435e95cca6a1a1000" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "imovel"`);
    await queryRunner.query(`DROP TYPE "public"."tipo_imovel"`);
  }
}
