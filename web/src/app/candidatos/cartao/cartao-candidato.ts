import { Component, computed, input } from '@angular/core';
import { linkDoEmail, linkDoTelefone, linkDoWhatsApp } from '../../comum/contato';
import { formatarDataHora, formatarTelefone } from '../../comum/formato';
import { nomearImovel } from '../../comum/imovel';
import { Retrato } from '../../comum/retrato';
import { LinkConversa } from '../../conversas/link/link-conversa';
import { Candidato } from '../candidatos.query';
import { ResumoImovel } from '../imovel/resumo-imovel';

/** Um pedido, com os dados do candidato e os caminhos para responder. */
@Component({
  selector: 'app-cartao-candidato',
  imports: [LinkConversa, ResumoImovel, Retrato],
  templateUrl: './cartao-candidato.html',
  styleUrl: './cartao-candidato.scss',
})
export class CartaoCandidato {
  readonly candidato = input.required<Candidato>();
  /** Desligado quando a lista é de um imóvel só, que já aparece acima dela. */
  readonly comImovel = input(true);

  protected readonly data = computed(() => formatarDataHora(this.candidato().criadoEm));
  protected readonly telefone = computed(() => formatarTelefone(this.candidato().telefone));
  protected readonly linkDoTelefone = computed(() => linkDoTelefone(this.candidato().telefone));
  protected readonly linkDoEmail = computed(() => linkDoEmail(this.candidato().email));
  protected readonly linkDoWhatsApp = computed(() => {
    const { nome, telefone, imovel } = this.candidato();
    return linkDoWhatsApp(
      telefone,
      `Olá, ${nome}! Recebi seu interesse em alugar o imóvel ${nomearImovel(imovel)}. ` +
        'Podemos conversar?',
    );
  });
}
