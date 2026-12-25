import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Apollo } from 'apollo-angular';
import { firstValueFrom } from 'rxjs';
import { CADASTRAR, Credenciais, DadosCadastro, ENTRAR, SAIR } from './sessao.mutation';
import { EU, Proprietario } from './sessao.query';

/** O login em si é um cookie que a página não consegue ler. Aqui fica só quem está logado. */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly apollo = inject(Apollo);
  private readonly router = inject(Router);

  private readonly atual = signal<Proprietario | null | undefined>(undefined);
  private consulta?: Promise<void>;

  /** `undefined` enquanto a API não respondeu; `null` para visitante. */
  readonly proprietario = this.atual.asReadonly();

  /** Pergunta à API uma única vez, mesmo se chamado por vários lugares ao abrir a página. */
  async carregar(): Promise<Proprietario | null> {
    if (this.atual() === undefined) await (this.consulta ??= this.consultar());
    return this.atual() ?? null;
  }

  async entrar(dados: Credenciais): Promise<void> {
    const { data } = await firstValueFrom(
      this.apollo.mutate({ mutation: ENTRAR, variables: { dados } }),
    );
    await this.trocar(data!.entrar);
  }

  /** Cria a conta. A API já devolve o login junto. */
  async cadastrar(dados: DadosCadastro): Promise<void> {
    const { data } = await firstValueFrom(
      this.apollo.mutate({ mutation: CADASTRAR, variables: { dados } }),
    );
    await this.trocar(data!.cadastrarProprietario);
  }

  async sair(): Promise<void> {
    await firstValueFrom(this.apollo.mutate({ mutation: SAIR }));
    await this.trocar(null);
    await this.router.navigateByUrl('/imoveis');
  }

  /** O proprietário mudou o próprio nome. */
  renomear(nome: string): void {
    this.atual.update((atual) => atual && { ...atual, nome });
  }

  /** A API avisou que o login não vale mais. */
  async encerrada(irParaLogin = true): Promise<void> {
    await this.trocar(null);
    if (irParaLogin) await this.router.navigateByUrl('/entrar');
  }

  private async consultar(): Promise<void> {
    const proprietario = await firstValueFrom(
      this.apollo.query({ query: EU, fetchPolicy: 'network-only' }),
    ).then(
      ({ data }) => data!.eu,
      // Sem resposta, a página segue como visitante.
      () => null,
    );
    // Se a pessoa entrou enquanto a consulta estava no caminho, vale o login.
    if (this.atual() === undefined) this.atual.set(proprietario);
  }

  /** Limpa o cache para um proprietário não ver dados de outro que usou o mesmo navegador. */
  private async trocar(proprietario: Proprietario | null): Promise<void> {
    this.atual.set(proprietario);
    await this.apollo.client.clearStore();
  }
}
