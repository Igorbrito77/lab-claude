import {
  Component,
  computed,
  effect,
  ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { debounce, disabled, form, FormField, validate } from '@angular/forms/signals';
import { Municipio, ROTULOS_DE_TIPO } from '../../imoveis/imovel.model';
import { levarAte } from '../levar-ate';
import { descreverPosicao, Posicao } from '../paginacao/pagina';
import { paradoAoApertar } from '../parado-ao-apertar';
import { normalizar } from '../texto';
import {
  CAMPOS_VAZIOS,
  CamposDosFiltros,
  nomeDoMunicipio,
  paraCampos,
  paraFiltros,
  problemaDaFaixa,
  problemaDoPreco,
} from './campos-dos-filtros';
import { Filtros, iguais } from './filtros-da-url';

const ESPERA_DO_PRECO_EM_MS = 500;

interface Opcao {
  valor: string;
  rotulo: string;
}

/** Filtros das duas listagens. Só avisa o que mudou: quem guarda os filtros e consulta é a listagem. */
@Component({
  selector: 'app-filtros-imoveis',
  imports: [FormField],
  templateUrl: './filtros-imoveis.html',
  styleUrl: './filtros-imoveis.scss',
})
export class FiltrosImoveis {
  /** Os que estão em vigor. */
  readonly filtros = input.required<Filtros>();
  readonly municipios = input<readonly Municipio[]>([]);
  readonly falhaNosMunicipios = input(false);
  /** Quantos imóveis foram encontrados e em que página a lista está, ou null se ela ainda não carregou. */
  readonly encontrados = input<Posicao | null>(null);
  readonly mudou = output<Filtros>();

  protected readonly tipos = Object.entries(ROTULOS_DE_TIPO);
  protected readonly quartos = ['1', '2', '3', '4'];

  private readonly campos = linkedSignal<Filtros, CamposDosFiltros>({
    source: this.filtros,
    // Se os campos já dizem o mesmo que os filtros recebidos, ficam como a pessoa escreveu.
    computation: (filtros, anterior) =>
      anterior && iguais(paraFiltros(anterior.value, filtros), filtros)
        ? anterior.value
        : paraCampos(filtros),
  });

  protected readonly formulario = form(this.campos, (campos) => {
    disabled(campos.bairro, { when: ({ valueOf }) => !valueOf(campos.municipio) });
    for (const preco of [campos.precoMinimo, campos.precoMaximo]) {
      debounce(preco, ESPERA_DO_PRECO_EM_MS);
      validate(preco, ({ value }) => comoErro(problemaDoPreco(value())));
    }
    validate(campos.precoMaximo, ({ value, valueOf }) =>
      comoErro(problemaDaFaixa(valueOf(campos.precoMinimo), value())),
    );
  });

  // Sair do campo confere o preço na hora, sem a espera de quem ainda digita.
  protected readonly erroNoMinimo = paradoAoApertar(
    () => this.formulario.precoMinimo().errors()[0]?.message,
  );
  protected readonly erroNoMaximo = paradoAoApertar(
    () => this.formulario.precoMaximo().errors()[0]?.message,
  );

  protected readonly opcoesDeMunicipio = computed(() =>
    comEscolhida(this.municipios().map(nomeDoMunicipio), this.campos().municipio),
  );
  protected readonly opcoesDeBairro = computed(() => {
    const escolhido = normalizar(this.campos().municipio);
    const municipio = this.municipios().find(
      (opcao) => normalizar(nomeDoMunicipio(opcao)) === escolhido,
    );
    return comEscolhida(municipio?.bairros ?? [], this.campos().bairro);
  });

  protected readonly preenchidos = computed(
    () => Object.values(this.campos()).filter((texto) => texto.trim()).length,
  );
  protected readonly resumo = computed(() => {
    const encontrados = this.encontrados();
    if (!encontrados || (!encontrados.total && !this.preenchidos())) return '';
    const { total } = encontrados;
    if (!total) return 'Nenhum imóvel encontrado';
    const quantidade = total === 1 ? '1 imóvel encontrado' : `${total} imóveis encontrados`;
    return quantidade + descreverPosicao(encontrados);
  });

  /** Só vale em tela estreita: nas outras, os campos estão sempre à vista. */
  protected readonly aberto = signal(false);

  private readonly textoDoResumo = viewChild.required<ElementRef<HTMLElement>>('textoDoResumo');

  constructor() {
    effect(() => {
      const campos = this.campos();
      untracked(() => {
        const novos = paraFiltros(campos, this.filtros());
        if (!iguais(novos, this.filtros())) this.mudou.emit(novos);
      });
    });
  }

  /** Leva a tela e o foco ao texto da quantidade, que fica logo acima da lista. */
  irParaOComeco(): void {
    levarAte(this.textoDoResumo().nativeElement);
  }

  /** Só quando a pessoa troca o município: abrir um link não pode apagar o bairro dele. */
  protected limparBairro(): void {
    this.formulario.bairro().value.set('');
  }

  protected limpar(): void {
    this.formulario().reset(CAMPOS_VAZIOS);
    // O botão some depois do clique. Sem isto, quem usa teclado perde o foco.
    this.textoDoResumo().nativeElement.focus();
  }
}

const comoErro = (message: string | null) => (message ? { kind: 'preco', message } : undefined);

/**
 * O valor escolhido precisa estar entre as opções, senão o campo aparece vazio com o filtro em vigor. Ele
 * pode vir de um link escrito de outro jeito, ou de um lugar que não tem mais imóvel.
 */
function comEscolhida(nomes: readonly string[], escolhida: string): Opcao[] {
  const procurada = normalizar(escolhida);
  const opcoes = nomes.map((nome) => ({
    valor: normalizar(nome) === procurada ? escolhida : nome,
    rotulo: nome,
  }));
  const falta = escolhida && !opcoes.some(({ valor }) => valor === escolhida);
  return falta ? [{ valor: escolhida, rotulo: escolhida }, ...opcoes] : opcoes;
}
