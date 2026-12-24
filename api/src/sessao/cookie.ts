import type { Request, Response } from 'express';

// O navegador não separa cookie por porta, por isso o nome próprio.
const NOME = 'aluguel_sessao';
const OPCOES = { httpOnly: true, sameSite: 'strict', path: '/' } as const;

export function lerToken(req: Request): string | undefined {
  const prefixo = `${NOME}=`;
  return req.headers.cookie
    ?.split(';')
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(prefixo))
    ?.slice(prefixo.length);
}

export function gravarToken(
  res: Response,
  token: string,
  expiraEm: Date,
): void {
  res.cookie(NOME, token, { ...OPCOES, expires: expiraEm });
}

export function apagarToken(res: Response): void {
  res.clearCookie(NOME, OPCOES);
}
