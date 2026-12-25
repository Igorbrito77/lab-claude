import { Field, InputType, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsOptional,
  Matches,
  Min,
  ValidateBy,
  type ValidationArguments,
} from 'class-validator';
import { apararOpcional, TextoOpcional } from '../../comum/campos.js';
import { emCentavos } from '../../comum/decimal.js';
import { TipoImovel } from '../tipo-imovel.enum.js';
import { UFS } from '../uf.js';

const PRECO = /^\d{1,10}(\.\d{1,2})?$/;

/** Zero passa: como limite, ele só não restringe nada. */
function Preco(): PropertyDecorator {
  return Matches(PRECO, {
    message:
      'Informe um valor com até 10 dígitos antes da vírgula e 2 casas decimais',
  });
}

/** Regra entre campos. Só roda com o campo preenchido, porque vem junto de `IsOptional`. */
function Conferir(
  name: string,
  message: string,
  aceita: (filtros: FiltrosImovelInput) => boolean,
): PropertyDecorator {
  return ValidateBy(
    {
      name,
      validator: {
        validate: (_valor, argumentos?: ValidationArguments) =>
          aceita(argumentos!.object as FiltrosImovelInput),
      },
    },
    { message },
  );
}

/**
 * Nos resolvers, o argumento é declarado sem `| null`: com ele o tipo emitido seria Object, e o
 * ValidationPipe não validaria nada.
 */
@InputType({
  description:
    'Todos opcionais. Vale o imóvel que atende a todos os informados',
})
export class FiltrosImovelInput {
  @Field(() => String, {
    nullable: true,
    description:
      'Exige a UF. Não diferencia acentos, maiúsculas e espaços sobrando',
  })
  @TextoOpcional(80)
  @Conferir('comUf', 'Informe também a UF', ({ uf }) => !!uf)
  cidade?: string | null;

  @Field(() => String, { nullable: true, description: 'Exige a cidade' })
  @Transform(apararOpcional)
  @IsOptional()
  @IsIn(UFS, { message: 'Informe uma UF válida' })
  @Conferir('comCidade', 'Informe também a cidade', ({ cidade }) => !!cidade)
  uf?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Exige cidade e UF. É comparado como a cidade',
  })
  @TextoOpcional(80)
  @Conferir(
    'comMunicipio',
    'Informe também a cidade e a UF',
    ({ cidade, uf }) => !!cidade && !!uf,
  )
  bairro?: string | null;

  @Field(() => TipoImovel, { nullable: true })
  @IsOptional()
  @IsEnum(TipoImovel, { message: 'Informe um tipo válido' })
  tipo?: TipoImovel | null;

  @Field(() => Int, {
    nullable: true,
    description: 'Imóvel sem quartos informados fica de fora',
  })
  @IsOptional()
  @Min(0, { message: 'Informe zero ou mais' })
  quartosMinimo?: number | null;

  @Field(() => String, {
    nullable: true,
    description: 'Decimal em texto, com ponto: "1234.10". O limite é incluído',
  })
  @Transform(apararOpcional)
  @IsOptional()
  @Preco()
  precoMinimo?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Decimal em texto, com ponto: "1234.10". O limite é incluído',
  })
  @Transform(apararOpcional)
  @IsOptional()
  @Conferir(
    'faixa',
    'O preço máximo não pode ser menor que o mínimo',
    ({ precoMinimo, precoMaximo }) =>
      // Preço fora do formato já é recusado pela regra dele.
      ![precoMinimo, precoMaximo].every((preco) => PRECO.test(preco ?? '')) ||
      emCentavos(precoMinimo!) <= emCentavos(precoMaximo!),
  )
  @Preco()
  precoMaximo?: string | null;
}
