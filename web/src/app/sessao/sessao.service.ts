import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Apollo } from 'apollo-angular';
import { filter, firstValueFrom, take } from 'rxjs';
import { CADASTRAR, Credenciais, DadosCadastro, ENTRAR, SAIR } from './sessao.mutation';
import { EU, Proprietario } from './sessao.query';
import { loginPedidoEm } from './voltar';

/** Tempo até perguntar de novo, quando a API não responde. */
const INTERVALO_EM_MS = 5000;

/** O login em si é um cookie que a página não consegue ler. Aqui fica só quem está logado. */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly apollo = inject(Apollo);
  private readonly router = inject(Router);

  private readonly atual = signal<Proprietario | null | undefined>(undefined);
  private consulta?: Promise<void>;
  private proxima?: ReturnType<typeof setTimeout>;
  /** De quem era a sessão que venceu. A tela pode continuar com os dados dessa pessoa. */
  private vencida?: string;

  /** `undefined` enquanto a API não respondeu; `null` para visitante. */
  readonly proprietario = this.atual.asReadonly();
  /** Avisa uma vez, assim que a API disser quem está logado, demore o que demorar. */
  readonly resposta = toObservable(this.atual).pipe(
    filter((atual) => atual !== undefined),
    take(1),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.proxima));
  }

  /**
   * Pergunta à API uma única vez, mesmo se chamado por vários lugares ao abrir a página. Se ela não
   * responder, devolve `undefined`, e a pergunta é repetida sozinha até haver resposta.
   */
  async carregar(): Promise<Proprietario | null | undefined> {
    if (this.atual() === undefined) await (this.consulta ??= this.consultar());
    return this.atual();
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
    this.vencida = undefined;
    await this.trocar(null);
    await this.router.navigateByUrl('/imoveis');
  }

  /** Se quem entrou não é a pessoa de antes de a sessão vencer. */
  mudouDeConta(): boolean {
    return !!this.vencida && this.vencida !== this.atual()?.id;
  }

  /** O proprietário mudou o próprio nome. */
  renomear(nome: string): void {
    this.atual.update((atual) => atual && { ...atual, nome });
  }

  /** A API avisou que o login não vale mais. */
  async encerrada(irParaLogin = true): Promise<void> {
    this.vencida = this.atual()?.id ?? this.vencida;
    await this.trocar(null);
    const { url } = this.router;
    // Já no login, por outro pedido recusado: ir de novo apagaria para onde a pessoa vai voltar.
    if (!irParaLogin || url.startsWith('/entrar')) return;
    await this.router.navigateByUrl(loginPedidoEm(url));
  }

  private async consultar(): Promise<void> {
    try {
      const { data } = await firstValueFrom(
        this.apollo.query({ query: EU, fetchPolicy: 'network-only' }),
      );
      // Se a pessoa entrou enquanto a consulta estava no caminho, vale o login.
      if (this.atual() === undefined) this.atual.set(data!.eu);
    } catch {
      this.proxima = setTimeout(() => {
        this.consulta = undefined;
        void this.carregar();
      }, INTERVALO_EM_MS);
    }
  }

  /** Limpa o cache para um proprietário não ver dados de outro que usou o mesmo navegador. */
  private async trocar(proprietario: Proprietario | null): Promise<void> {
    this.atual.set(proprietario);
    await this.apollo.client.clearStore();
  }
}
