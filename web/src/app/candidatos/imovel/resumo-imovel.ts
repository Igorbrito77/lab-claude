import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatarCep, formatarReais } from '../../comum/formato';
import { escreverEndereco, FOTO_PADRAO, nomearImovel } from '../../comum/imovel';
import { ImovelDoCandidato } from '../candidatos.query';

/** O imóvel que alguém quer alugar: ao lado do pedido ou, com o endereço completo, acima da lista. */
@Component({
  selector: 'app-resumo-imovel',
  imports: [RouterLink],
  templateUrl: './resumo-imovel.html',
  styleUrl: './resumo-imovel.scss',
})
export class ResumoImovel {
  readonly imovel = input.required<ImovelDoCandidato>();
  readonly comEndereco = input(false);

  protected readonly nome = computed(() => nomearImovel(this.imovel()));
  protected readonly capa = computed(() => this.imovel().fotos[0]?.url ?? FOTO_PADRAO);
  protected readonly valor = computed(() => formatarReais(this.imovel().valorAluguel));
  protected readonly endereco = computed(() => {
    const { bairro, cidade, uf, cep } = this.imovel();
    return `${escreverEndereco(this.imovel())}, ${bairro}, ${cidade}/${uf}, CEP ${formatarCep(cep)}`;
  });
}
