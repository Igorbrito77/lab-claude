import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { conferirSenha } from '../proprietario/senha.js';
import type { CredenciaisInput } from './dto/credenciais.input.js';
import { Sessao } from './sessao.entity.js';
import { CredenciaisInvalidas } from './sessao.erros.js';

const DURACAO_EM_MS = 8 * 60 * 60 * 1000;

@Injectable()
export class SessaoService {
  constructor(
    @InjectRepository(Sessao) private readonly sessoes: Repository<Sessao>,
    @InjectRepository(Proprietario)
    private readonly proprietarios: Repository<Proprietario>,
  ) {}

  async entrar({ email, senha }: CredenciaisInput) {
    const encontrado = await this.proprietarios.findOne({
      where: { email: email.toLowerCase() },
      select: { id: true, nome: true, senhaHash: true },
    });
    const confere = await conferirSenha(senha, encontrado?.senhaHash);
    if (!encontrado || !confere) throw new CredenciaisInvalidas();
    return { proprietario: encontrado, ...(await this.abrir(encontrado.id)) };
  }

  /** Começa um login de quem já provou quem é: conferiu a senha ou acabou de criar a conta. */
  async abrir(
    proprietarioId: string,
  ): Promise<{ token: string; expiraEm: Date }> {
    const agora = new Date();
    await this.sessoes.delete({ expiraEm: LessThanOrEqual(agora) });

    const token = randomBytes(32).toString('base64url');
    const expiraEm = new Date(agora.getTime() + DURACAO_EM_MS);
    await this.sessoes.insert({
      tokenHash: resumir(token),
      proprietarioId,
      expiraEm,
    });
    return { token, expiraEm };
  }

  /** Dono do login em vigor, ou null se o token não existir, não valer mais ou estiver vencido. */
  async identificar(token: string | undefined): Promise<Proprietario | null> {
    if (!token) return null;
    const sessao = await this.sessoes.findOne({
      where: { tokenHash: resumir(token), expiraEm: MoreThan(new Date()) },
      relations: { proprietario: true },
    });
    return sessao?.proprietario ?? null;
  }

  async sair(token: string | undefined): Promise<void> {
    if (token) await this.sessoes.delete({ tokenHash: resumir(token) });
  }
}

/** O token já é aleatório e longo, então um hash rápido basta. */
function resumir(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
