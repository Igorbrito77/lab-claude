import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsEnum,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import {
  aparar,
  apararOpcional,
  TextoObrigatorio,
  TextoOpcional,
} from '../../comum/campos.js';
import { TipoImovel } from '../tipo-imovel.enum.js';
import { UFS } from '../uf.js';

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

  // Lista vazia passa aqui: ela é válida na edição de imóvel anterior às fotos. O service decide.
  @Field(() => [ID], {
    description:
      'Todas as fotos do imóvel, na ordem da galeria. Envie os arquivos antes, em POST /fotos',
  })
  @ArrayMaxSize(10, { message: 'Use até 10 fotos' })
  @ArrayUnique({ message: 'Há foto repetida' })
  @IsUUID('all', { each: true, message: 'Foto não encontrada' })
  fotos!: string[];
}
