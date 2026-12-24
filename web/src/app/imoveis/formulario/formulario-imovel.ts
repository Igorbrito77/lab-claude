import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Campo } from '../../comum/campo';
import { CidadesService } from '../../comum/cidades.service';
import { Combobox } from '../../comum/combobox/combobox';
import { lerErro } from '../../comum/erro-api';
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

/** Cadastro (sem id) e edição (com o id da rota). */
@Component({
  selector: 'app-formulario-imovel',
  imports: [Campo, Combobox, FormField, FormRoot, FotosDoImovel, RouterLink],
  templateUrl: './formulario-imovel.html',
  styleUrl: './formulario-imovel.scss',
})
export class FormularioImovel {
  private readonly servico = inject(ImoveisService);
  private readonly servicoDeFotos = inject(FotosService);
  private readonly servicoDeCidades = inject(CidadesService);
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

  /** Só quando a pessoa troca a UF: abrir a edição não pode apagar a cidade gravada. */
  protected limparCidade(): void {
    this.formulario.cidade().value.set('');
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
    await this.router.navigateByUrl('/meus-imoveis');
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
