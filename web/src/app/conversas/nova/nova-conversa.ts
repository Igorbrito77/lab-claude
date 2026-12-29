import { Component, computed, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, map, Observable, of, throwError } from 'rxjs';
import { lerErro } from '../../comum/erro-api';
import { CONVERSA_INICIADA } from '../conversa-iniciada';
import { Com, Participante } from '../conversas.query';
import { ConversasService } from '../conversas.service';
import { Escrever } from '../escrever/escrever';
import { PessoaDaConversa } from '../pessoa/pessoa-da-conversa';

/** O endereço para onde ir, quando a conversa não começa aqui, ou com quem é a que vai começar. */
type Comeco = { destino: string; outro?: never } | { destino?: never; outro: Participante };

/** Por que a API não abre a conversa. O motivo vem dela, e tentar de novo não adianta. */
const RECUSAS: Partial<Record<string, string>> = {
  IMOVEL_INDISPONIVEL: 'Imóvel indisponível',
  CANDIDATO_NAO_ENCONTRADO: 'Candidato não encontrado',
  CANDIDATO_SEM_CONTA: 'Candidato sem conta',
};

/**
 * A conversa com alguém antes da primeira mensagem. Abrir e sair sem enviar não grava nada. O imóvel ou o
 * pedido do endereço só dizem quem é a pessoa: a conversa não fica ligada a eles.
 */
@Component({
  selector: 'app-nova-conversa',
  imports: [Escrever, PessoaDaConversa, RouterLink],
  templateUrl: './nova-conversa.html',
  styleUrl: '../conversa.scss',
})
export class NovaConversa {
  private readonly servico = inject(ConversasService);
  private readonly router = inject(Router);

  /** Dado da rota. */
  readonly com = input.required<Com>();
  /** Do imóvel ou do pedido do candidato. Parâmetro da rota. */
  readonly id = input.required<string>();

  protected readonly consulta = rxResource({
    params: () => ({ com: this.com(), id: this.id() }),
    stream: ({ params }) => this.decidir(params.com, params.id),
  });
  protected readonly outro = computed(() =>
    this.consulta.hasValue() ? this.consulta.value().outro : undefined,
  );
  protected readonly recusa = computed(() => {
    const { codigo, mensagem } = lerErro(this.consulta.error());
    const titulo = codigo && RECUSAS[codigo];
    return titulo ? { titulo, mensagem } : null;
  });

  private readonly corpo = viewChild.required<ElementRef<HTMLElement>>('corpo');

  constructor() {
    effect(() => {
      const destino = this.consulta.hasValue() ? this.consulta.value().destino : undefined;
      // Esta tela sai do histórico: "voltar" leva ao imóvel ou aos candidatos.
      if (destino) void this.router.navigateByUrl(destino, { replaceUrl: true });
    });
  }

  protected readonly enviar = async (texto: string): Promise<void> => {
    const conversa = await firstValueFrom(this.servico.iniciar(this.com(), this.id(), texto));
    await this.router.navigate(['/conversas', conversa], {
      replaceUrl: true,
      info: CONVERSA_INICIADA,
    });
  };

  protected tentarDeNovo(): void {
    this.consulta.reload();
    // O botão some. Sem isto, quem usa teclado perde o foco.
    this.corpo().nativeElement.focus();
  }

  private decidir(com: Com, id: string): Observable<Comeco> {
    return this.servico.procurar(com, id).pipe(
      map(({ conversaId, outro }): Comeco =>
        conversaId ? { destino: `/conversas/${conversaId}` } : { outro },
      ),
      // Quem pediu a conversa como visitante e entrou como o próprio dono.
      catchError((erro: unknown) =>
        lerErro(erro).codigo === 'CONVERSA_NO_PROPRIO_IMOVEL'
          ? of({ destino: `/imoveis/${id}` })
          : throwError(() => erro),
      ),
    );
  }
}
