import { applyDecorators } from '@nestjs/common';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export function aparar({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export function apararOpcional(parametros: TransformFnParams): unknown {
  const valor = aparar(parametros);
  return valor === '' ? null : valor;
}

/** Só espaços conta como vazio. */
export function TextoObrigatorio(maximo: number): PropertyDecorator {
  return applyDecorators(
    Transform(aparar),
    IsNotEmpty({ message: 'Campo obrigatório' }),
    MaxLength(maximo, { message: `Use até ${maximo} caracteres` }),
  );
}

export function TextoOpcional(maximo: number): PropertyDecorator {
  return applyDecorators(
    Transform(apararOpcional),
    IsOptional(),
    MaxLength(maximo, { message: `Use até ${maximo} caracteres` }),
  );
}
