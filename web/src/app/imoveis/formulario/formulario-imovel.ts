import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  firstValueFrom,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { Campo } from '../../comum/campo';
import { CepService, EnderecoDoCep } from '../../comum/cep.service';
import { CidadesService } from '../../comum/cidades.service';
import { Combobox } from '../../comum/combobox/combobox';
import { lerErro } from '../../comum/erro-api';
import { lerCep } from '../../comum/formato';
import { EnderecoDoMapa } from '../../comum/mapa/localizacao.service';
import { Mapa } from '../../comum/mapa/mapa';
import { normalizar } from '../../comum/texto';
import { FotosService } from '../fotos.service';
import { ROTULOS_DE_TIPO, UFS } from '../imovel.model';
import { ImoveisService } from '../imoveis.service';
import {
  DadosFormulario,
  FORMULARIO_VAZIO,
  ListaDeCidades,
  paraDados,
  paraFormulario,
  regrasDoFormulario,
} from './dados-formulario';
import { FotoEscolhida } from './fotos/foto-escolhida';
import { FotosDoImovel } from './fotos/fotos-do-imovel';

/** Para o mapa mudar uma vez só, e não a cada tecla. */
const ESPERA_DO_MAPA_EM_MS = 1000;

/** Cadastro (sem id) e edição (com o id da rota). */
@Component({
  selector: 'app-formulario-imovel',
  imports: [Campo, Combobox, FormField, FormRoot, FotosDoImovel, Mapa, RouterLink],
  templateUrl: './formulario-imovel.html',
  styleUrl: './formulario-imovel.scss',
})
export class FormularioImovel {
  private readonly servico = inject(ImoveisService);
  private readonly servicoDeFotos = inject(FotosService);
  private readonly servicoDeCidades = inject(CidadesService);
  private readonly servicoDeCep = inject(CepService);
  private readonly router = inject(Router);

  /** Parâmetro da rota. */
  readonly id = input<string>();

  protected readonly tipos = Object.entries(ROTULOS_DE_TIPO);
  protected readonly ufs = UFS;

  protected readonly imovel = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.servico.buscar(params),
  });
  protected readonly erroAoAbrir = computed(() => {
    const erro = this.imovel.error();
    return erro ? lerErro(erro).mensagem : '';
  });
  protected readonly inativo = computed(() => this.imovel.hasValue() && !this.imovel.value().ativo);

  protected readonly erroAoSalvar = signal('');
  private readonly dados = linkedSignal<DadosFormulario>(() =>
    this.imovel.hasValue() ? paraFormulario(this.imovel.value()) : FORMULARIO_VAZIO,
  );

  private readonly uf = computed(() => this.dados().uf);
  private readonly consultaDeCidades = rxResource({
    // Imóvel inativo não mostra o formulário, então não precisa da lista.
    params: () => (this.inativo() ? undefined : this.uf() || undefined),
    stream: ({ params }) => this.servicoDeCidades.listar(params),
  });
  protected readonly cidades = computed<ListaDeCidades>(() => {
    if (this.consultaDeCidades.error()) return 'falhou';
    return this.consultaDeCidades.hasValue() ? this.consultaDeCidades.value() : 'carregando';
  });
  protected readonly nomesDasCidades = computed(() => {
    const cidades = this.cidades();
    return typeof cidades === 'string' ? [] : cidades;
  });
  protected readonly dicaDaCidade = computed(() => {
    if (!this.uf()) return 'Escolha a UF primeiro';
    return this.cidades() === 'carregando' ? 'Carregando cidades...' : '';
  });

  /** O que a pessoa digita no CEP. Abrir a edição não passa por aqui, então não altera o endereço. */
  protected readonly cepDigitado = new Subject<string>();
  /** CEP a que o endereço dos campos já corresponde. */
  private readonly cepDoEndereco = linkedSignal(() =>
    this.imovel.hasValue() ? this.imovel.value().cep : '',
  );
  /** O que o último CEP preencheu, para não apagar o que a pessoa digitou. */
  private readonly preenchidoPeloCep = signal({ logradouro: '', bairro: '' });
  protected readonly avisoDoCep = toSignal(
    this.cepDigitado.pipe(
      map(lerCep),
      distinctUntilChanged(),
      // Um CEP novo, mesmo incompleto, cancela a busca do anterior.
      switchMap((cep) =>
        cep && cep !== this.cepDoEndereco() ? this.preencherPeloCep(cep) : of(''),
      ),
    ),
    { initialValue: '' },
  );

  protected readonly formulario = form(
    this.dados,
    regrasDoFormulario({
      cidades: this.cidades,
      original: computed(() => (this.imovel.hasValue() ? this.imovel.value() : undefined)),
    }),
    {
      submission: {
        action: () => this.salvar(),
        onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  private readonly enderecoDigitado = computed<EnderecoDoMapa | undefined>(
    () => {
      const { logradouro, numero, bairro, cidade, uf, cep } = this.dados();
      // O nome da cidade ainda pela metade não vale uma busca.
      const foraDaLista = this.formulario
        .cidade()
        .errors()
        .some(({ kind }) => kind === 'lista');
      if (!uf || !cidade.trim() || foraDaLista) return undefined;
      return {
        logradouro: logradouro.trim(),
        numero: numero.trim(),
        bairro: bairro.trim(),
        cidade: cidade.trim(),
        uf,
        cep: lerCep(cep),
      };
    },
    // Mexer nos outros campos do formulário não conta como mudança de endereço.
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  protected readonly enderecoDoMapa = toSignal(
    toObservable(this.enderecoDigitado).pipe(
      switchMap((endereco) =>
        endereco ? timer(ESPERA_DO_MAPA_EM_MS).pipe(map(() => endereco)) : of(undefined),
      ),
    ),
  );

  /** Só quando a pessoa troca a UF: abrir a edição não pode apagar a cidade gravada. */
  protected limparCidade(): void {
    this.formulario.cidade().value.set('');
  }

  /** Devolve o aviso a mostrar junto do CEP. */
  private preencherPeloCep(cep: string): Observable<string> {
    return this.servicoDeCep.buscar(cep).pipe(
      switchMap((endereco) => (endereco ? this.comCidadeDaLista(endereco) : of(null))),
      map((endereco) => {
        if (!endereco) return 'CEP não encontrado. Confira ou digite o endereço.';
        this.preencherEndereco(endereco);
        this.cepDoEndereco.set(cep);
        return '';
      }),
      catchError(() => of('Não foi possível buscar o CEP. Digite o endereço.')),
      startWith('Buscando endereço...'),
    );
  }

  /** O campo Cidade só aceita nome da lista. Se ela não puder ser carregada, vale o nome recebido. */
  private comCidadeDaLista(endereco: EnderecoDoCep): Observable<EnderecoDoCep> {
    const procurada = normalizar(endereco.cidade);
    return this.servicoDeCidades.listar(endereco.uf).pipe(
      map((cidades) => cidades.find((nome) => normalizar(nome) === procurada) ?? ''),
      catchError(() => of(endereco.cidade)),
      map((cidade) => ({ ...endereco, cidade })),
    );
  }

  private preencherEndereco({ logradouro, bairro, cidade, uf }: EnderecoDoCep): void {
    const anterior = this.preenchidoPeloCep();
    this.dados.update((dados) => ({
      ...dados,
      // Sem rua ou bairro no CEP novo, só sai o que veio do anterior.
      logradouro: logradouro || (dados.logradouro === anterior.logradouro ? '' : dados.logradouro),
      bairro: bairro || (dados.bairro === anterior.bairro ? '' : dados.bairro),
      cidade,
      uf,
    }));
    this.preenchidoPeloCep.set({ logradouro, bairro });
  }

  private async salvar(): Promise<TreeValidationResult> {
    this.erroAoSalvar.set('');
    try {
      if (!(await this.enviarFotos())) return undefined;
      const id = this.id();
      const dados = paraDados(this.dados());
      await firstValueFrom(id ? this.servico.editar(id, dados) : this.servico.cadastrar(dados));
    } catch (erro) {
      const { mensagem, campos } = lerErro(erro);
      this.erroAoSalvar.set(mensagem);
      return campos
        .filter(({ campo }) => campo in FORMULARIO_VAZIO)
        .map(({ campo, mensagem: message }) => ({
          kind: 'api',
          message,
          fieldTree: this.formulario[campo as keyof DadosFormulario],
        }));
    }
    // De volta à lista como ela estava, com os filtros.
    await this.router.navigate(['/meus-imoveis'], { queryParamsHandling: 'preserve' });
    return undefined;
  }

  /**
   * Envia as fotos novas, uma por vez. A que já foi aceita guarda o id e não é reenviada se for preciso
   * tentar de novo. Devolve false se alguma foi recusada: o motivo aparece na própria foto.
   */
  private async enviarFotos(): Promise<boolean> {
    // Relê a lista a cada envio, porque a pessoa pode incluir ou remover fotos enquanto espera.
    let foto;
    while ((foto = this.dados().fotos.find(({ id, erro }) => !id && !erro))) {
      try {
        const { id } = await this.servicoDeFotos.enviar(foto.arquivo!);
        this.atualizarFoto(foto.url, { id });
      } catch (erro) {
        const { codigo, mensagem } = lerErro(erro);
        if (codigo !== 'FOTO_INVALIDA') throw erro;
        this.atualizarFoto(foto.url, { erro: mensagem });
      }
    }
    return !this.dados().fotos.some(({ erro }) => erro);
  }

  private atualizarFoto(url: string, mudanca: Partial<FotoEscolhida>): void {
    this.dados.update((dados) => ({
      ...dados,
      fotos: dados.fotos.map((foto) => (foto.url === url ? { ...foto, ...mudanca } : foto)),
    }));
  }
}
