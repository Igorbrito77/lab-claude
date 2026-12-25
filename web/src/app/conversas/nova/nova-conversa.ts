import { Component, computed, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, map, Observable, of, switchMap } from 'rxjs';
import { AnunciosService } from '../../anuncios/anuncios.service';
import { lerErro } from '../../comum/erro-api';
import { AnuncioAberto } from '../../imoveis/imovel.model';
import { AssuntoDaConversa } from '../assunto/assunto-da-conversa';
import { CONVERSA_INICIADA } from '../conversa-iniciada';
import { Assunto } from '../conversas.query';
import { ConversasService } from '../conversas.service';
import { Escrever } from '../escrever/escrever';

/** O endereço para onde ir, quando a conversa não começa aqui, ou o assunto da que vai começar. */
type Comeco = { destino: string; assunto?: never } | { destino?: never; assunto: Assunto };

/** A conversa sobre um imóvel antes da primeira mensagem. Abrir e sair sem enviar não grava nada. */
@Component({
  selector: 'app-nova-conversa',
  imports: [AssuntoDaConversa, Escrever, RouterLink],
  templateUrl: './nova-conversa.html',
  styleUrl: '../conversa.scss',
})
export class NovaConversa {
  private readonly servico = inject(ConversasService);
  private readonly anuncios = inject(AnunciosService);
  private readonly router = inject(Router);

  /** Do imóvel. Parâmetro da rota. */
  readonly id = input.required<string>();

  protected readonly consulta = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.decidir(params),
  });
  protected readonly assunto = computed(() =>
    this.consulta.hasValue() ? this.consulta.value().assunto : undefined,
  );
  protected readonly indisponivel = computed(
    () => lerErro(this.consulta.error()).codigo === 'IMOVEL_INDISPONIVEL',
  );

  private readonly corpo = viewChild.required<ElementRef<HTMLElement>>('corpo');

  constructor() {
    effect(() => {
      const destino = this.consulta.hasValue() ? this.consulta.value().destino : undefined;
      // Esta tela sai do histórico: "voltar" leva ao imóvel.
      if (destino) void this.router.navigateByUrl(destino, { replaceUrl: true });
    });
  }

  protected readonly enviar = async (texto: string): Promise<void> => {
    const conversa = await firstValueFrom(this.servico.iniciar(this.id(), texto));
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

  /** Pergunta primeiro pela conversa, que continua existindo depois que o imóvel é inativado. */
  private decidir(imovelId: string): Observable<Comeco> {
    return this.servico.buscarSobreImovel(imovelId).pipe(
      switchMap((conversa): Observable<Comeco> => {
        if (conversa) return of({ destino: `/conversas/${conversa}` });
        return this.anuncios
          .buscar(imovelId)
          .pipe(
            map((anuncio) =>
              anuncio.meu
                ? { destino: `/imoveis/${imovelId}` }
                : { assunto: descreverAssunto(anuncio) },
            ),
          );
      }),
    );
  }
}

function descreverAssunto(anuncio: AnuncioAberto): Assunto {
  const { id, tipo, bairro, cidade, fotos, proprietario } = anuncio;
  return {
    outro: { nome: proprietario.nome, foto: proprietario.foto },
    imovel: { id, tipo, bairro, cidade, ativo: true, capa: fotos[0] ?? null },
  };
}
