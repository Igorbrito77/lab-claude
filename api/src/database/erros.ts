import { QueryFailedError } from 'typeorm';

const VIOLACAO_DE_UNICIDADE = '23505';

/** Diz se o erro veio da restrição única informada. */
export function violaUnicidade(erro: unknown, restricao: string): boolean {
  if (!(erro instanceof QueryFailedError)) return false;
  const { code, constraint } = erro.driverError as {
    code?: string;
    constraint?: string;
  };
  return code === VIOLACAO_DE_UNICIDADE && constraint === restricao;
}
