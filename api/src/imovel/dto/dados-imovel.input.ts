import { applyDecorators } from '@nestjs/common';
import { Field, InputType, Int } from '@nestjs/graphql';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoImovel } from '../tipo-imovel.enum.js';
import { UFS } from '../uf.js';

function aparar({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function apararOpcional(parametros: TransformFnParams): unknown {
  const valor = aparar(parametros);
  return valor === '' ? null : valor;
}

function TextoObrigatorio(maximo: number): PropertyDecorator {
  return applyDecorators(
    Transform(aparar),
    IsNotEmpty({ message: 'Campo obrigatório' }),
    MaxLength(maximo, { message: `Use até ${maximo} caracteres` }),
  );
}

function TextoOpcional(maximo: number): PropertyDecorator {
  return applyDecorators(
    Transform(apararOpcional),
    IsOptional(),
    MaxLength(maximo, { message: `Use até ${maximo} caracteres` }),
  );
}

/** Texto como "1234.10": maior que zero, até 2 casas e sem passar do que a coluna comporta. */
function DecimalPositivo(digitosInteiros: number): PropertyDecorator {
  return Matches(
    new RegExp(`^(?!0+(\\.0+)?$)\\d{1,${digitosInteiros}}(\\.\\d{1,2})?$`),
    {
      message: `Informe um valor maior que zero, com até ${digitosInteiros} dígitos antes da vírgula e 2 casas decimais`,
    },
  );
}

@InputType()
export class DadosImovelInput {
  // O GraphQL já garante o enum, mas o whitelist descarta campo sem regra de validação.
  @Field(() => TipoImovel)
  @IsEnum(TipoImovel, { message: 'Informe um tipo válido' })
  tipo!: TipoImovel;

  @Field(() => String, { description: '8 dígitos, com ou sem hífen' })
  @Transform((parametros) => {
    const valor = aparar(parametros);
    return typeof valor === 'string'
      ? valor.replace(/^(\d{5})-(\d{3})$/, '$1$2')
      : valor;
  })
  @Matches(/^\d{8}$/, { message: 'Informe um CEP com 8 dígitos' })
  cep!: string;

  @Field(() => String)
  @TextoObrigatorio(150)
  logradouro!: string;

  @Field(() => String)
  @TextoObrigatorio(10)
  numero!: string;

  @Field(() => String, { nullable: true })
  @TextoOpcional(60)
  complemento?: string | null;

  @Field(() => String)
  @TextoObrigatorio(80)
  bairro!: string;

  @Field(() => String)
  @TextoObrigatorio(80)
  cidade!: string;

  @Field(() => String)
  @IsIn(UFS, { message: 'Informe uma UF válida' })
  uf!: string;

  @Field(() => String, {
    description: 'Decimal em texto, com ponto: "1234.10"',
  })
  @DecimalPositivo(10)
  valorAluguel!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @Min(0, { message: 'Informe zero ou mais' })
  quartos?: number | null;

  @Field(() => String, {
    nullable: true,
    description: 'Decimal em texto, com ponto: "72.50"',
  })
  @Transform(apararOpcional)
  @IsOptional()
  @DecimalPositivo(8)
  areaM2?: string | null;

  @Field(() => String, { nullable: true })
  @TextoOpcional(1000)
  descricao?: string | null;
}
