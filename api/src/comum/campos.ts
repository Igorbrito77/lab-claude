import { applyDecorators } from '@nestjs/common';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  Matches,
  ValidateBy,
} from 'class-validator';

export function aparar({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export function apararOpcional(parametros: TransformFnParams): unknown {
  const valor = aparar(parametros);
  return valor === '' ? null : valor;
}

/**
 * Conta como o `varchar(n)` do Postgres. O `MaxLength` do class-validator não conta o caractere invisível que
 * acompanha alguns emojis, e o texto que ele deixasse passar seria recusado só na gravação.
 */
function Ate(maximo: number): PropertyDecorator {
  return ValidateBy(
    {
      name: 'ate',
      constraints: [maximo],
      validator: {
        validate: (valor: unknown) =>
          typeof valor === 'string' && [...valor].length <= maximo,
      },
    },
    { message: `Use até ${maximo} caracteres` },
  );
}

/** Só espaços conta como vazio. */
export function TextoObrigatorio(maximo: number): PropertyDecorator {
  return applyDecorators(
    Transform(aparar),
    IsNotEmpty({ message: 'Campo obrigatório' }),
    Ate(maximo),
  );
}

export function TextoOpcional(maximo: number): PropertyDecorator {
  return applyDecorators(Transform(apararOpcional), IsOptional(), Ate(maximo));
}

export function Email(): PropertyDecorator {
  return applyDecorators(
    IsEmail({}, { message: 'Informe um e-mail válido' }),
    TextoObrigatorio(254),
  );
}

export const FORMATO_DO_TELEFONE =
  'DDD e número, com ou sem parênteses, espaço e hífen';

/** Chega ao serviço só com os dígitos. */
export function Telefone(): PropertyDecorator {
  return applyDecorators(
    Matches(/^\d{10,11}$/, {
      message: 'Informe o telefone com DDD, como (31) 99999-0000',
    }),
    Transform(({ value }: TransformFnParams): unknown =>
      typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value,
    ),
  );
}

export function TelefoneOpcional(): PropertyDecorator {
  return applyDecorators(Telefone(), Transform(apararOpcional), IsOptional());
}
