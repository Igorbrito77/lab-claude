import {
  FieldTree,
  FieldValidator,
  maxLength,
  PathKind,
  required,
  SchemaPath,
  SchemaPathRules,
  validate,
  ValidationError,
} from '@angular/forms/signals';
import { CampoInvalido } from './erro-api';

/*
 * Regras que mais de um formulário usa. Só antecipam o aviso: quem garante é a API, com as mesmas regras
 * em `api/src/comum/campos.ts`.
 */

type CampoDeTexto<Tipo extends PathKind> = SchemaPath<string, SchemaPathRules.Supported, Tipo>;

export const OBRIGATORIO = { message: 'Campo obrigatório' };

/** Obrigatório de verdade: só espaços não vale. */
export function textoObrigatorio<Tipo extends PathKind>(
  campo: CampoDeTexto<Tipo>,
  maximo?: number,
): void {
  required(campo, OBRIGATORIO);
  validate(campo, ({ value }) =>
    value() && !value().trim() ? { kind: 'vazio', ...OBRIGATORIO } : undefined,
  );
  if (maximo) textoAte(campo, maximo);
}

export function textoAte<Tipo extends PathKind>(campo: CampoDeTexto<Tipo>, maximo: number): void {
  maxLength(campo, maximo, { message: `Use até ${maximo} caracteres` });
}

/** Campo vazio passa: se ele for obrigatório, quem avisa é o `required`. */
export function formato(padrao: RegExp, message: string): FieldValidator<string> {
  return ({ value }) => {
    const texto = value().trim();
    return texto && !padrao.test(texto) ? { kind: 'formato', message } : undefined;
  };
}

export function telefone<Tipo extends PathKind>(campo: CampoDeTexto<Tipo>): void {
  validate(campo, ({ value }) =>
    !value().trim() || /^\d{10,11}$/.test(value().replace(/[\s()-]/g, ''))
      ? undefined
      : { kind: 'formato', message: 'Informe o telefone com DDD, como (31) 99999-0000' },
  );
}

export function email<Tipo extends PathKind>(campo: CampoDeTexto<Tipo>): void {
  textoObrigatorio(campo, 254);
  validate(campo, formato(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Informe um e-mail válido'));
}

/** Leva a recusa da API até os campos. O que a tela não tem fica só na mensagem geral. */
export function errosDaApi<T extends object>(
  campos: CampoInvalido[],
  formulario: FieldTree<T>,
  dados: T,
): ValidationError.WithFieldTree[] {
  const porNome = formulario as unknown as Record<string, FieldTree<unknown>>;
  return campos
    .filter(({ campo }) => campo in dados)
    .map(({ campo, mensagem }) => ({ kind: 'api', message: mensagem, fieldTree: porNome[campo] }));
}
