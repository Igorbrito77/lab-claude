import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, FormRoot, readonly, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Campo } from '../comum/campo';
import { lerErro } from '../comum/erro-api';
import { formatarTelefone } from '../comum/formato';
import { email, errosDaApi, telefone, textoAte, textoObrigatorio } from '../comum/regras';
import { FotoEscolhida, fotoGravada } from '../imoveis/formulario/fotos/foto-escolhida';
import { FotosService } from '../imoveis/fotos.service';
import { CONTA_CRIADA } from '../sessao/conta-criada';
import { FotoDoPerfil } from './foto/foto-do-perfil';
import { Perfil } from './perfil.query';
import { PerfilService } from './perfil.service';

/** O que está nos campos da tela: fora a foto, tudo texto, como a pessoa digitou. */
interface DadosFormulario extends Record<Exclude<keyof Perfil, 'foto'>, string> {
  foto: FotoEscolhida | null;
}

const VAZIO: DadosFormulario = { nome: '', email: '', telefone: '', apresentacao: '', foto: null };

function paraFormulario({ nome, email, telefone, apresentacao, foto }: Perfil): DadosFormulario {
  return {
    nome,
    email,
    telefone: formatarTelefone(telefone ?? ''),
    apresentacao: apresentacao ?? '',
    foto: foto && fotoGravada(foto),
  };
}

@Component({
  selector: 'app-meu-perfil',
  imports: [Campo, FormField, FormRoot, FotoDoPerfil, RouterLink],
  templateUrl: './meu-perfil.html',
  styleUrl: './meu-perfil.scss',
})
export class MeuPerfil {
  private readonly servico = inject(PerfilService);
  private readonly servicoDeFotos = inject(FotosService);

  /** Acabou de vir do cadastro. */
  protected readonly contaCriada = inject(Router).currentNavigation()?.extras.info === CONTA_CRIADA;

  /** Como está gravado. */
  protected readonly perfil = rxResource({ stream: () => this.servico.buscar() });
  private readonly dados = linkedSignal<DadosFormulario>(() =>
    this.perfil.hasValue() ? paraFormulario(this.perfil.value()) : VAZIO,
  );

  protected readonly erro = signal('');
  protected readonly recusaDaFoto = signal('');
  private readonly dadosSalvos = signal<DadosFormulario | undefined>(undefined);
  /** O aviso some assim que a pessoa muda outra coisa. */
  protected readonly salvo = computed(() => this.dadosSalvos() === this.dados());

  protected readonly formulario = form(
    this.dados,
    (perfil) => {
      textoObrigatorio(perfil.nome, 120);
      email(perfil.email);
      readonly(perfil.email);
      telefone(perfil.telefone);
      textoAte(perfil.apresentacao, 1000);
    },
    {
      submission: {
        action: () => this.salvar(),
        onInvalid: (formulario) => formulario().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  private async salvar(): Promise<TreeValidationResult> {
    this.erro.set('');
    this.dadosSalvos.set(undefined);
    try {
      if (!(await this.enviarFoto())) return undefined;

      const enviados = this.dados();
      const gravado = await firstValueFrom(
        this.servico.editar({
          nome: enviados.nome.trim(),
          telefone: enviados.telefone.trim() || null,
          apresentacao: enviados.apresentacao.trim() || null,
          foto: enviados.foto?.id ?? null,
        }),
      );
      const digitados = this.dados();
      this.perfil.set(gravado);
      this.dadosSalvos.set(this.dados());
      // O que foi digitado durante o envio continua na tela, ainda por salvar.
      if (digitados !== enviados) this.dados.set(digitados);
    } catch (erro) {
      const { mensagem, campos } = lerErro(erro);
      this.erro.set(mensagem);
      return errosDaApi(campos, this.formulario, this.dados());
    }
    return undefined;
  }

  /**
   * Envia a foto recém-escolhida. Aceita, ela guarda o id e não é reenviada se for preciso tentar de novo.
   * Recusada, devolve false, e a gravada volta para o lugar.
   */
  private async enviarFoto(): Promise<boolean> {
    this.recusaDaFoto.set('');
    let foto;
    // Relê a cada envio, porque a pessoa pode trocar a foto enquanto espera.
    while ((foto = this.dados().foto) && !foto.id) {
      try {
        const { id } = await this.servicoDeFotos.enviar(foto.arquivo!);
        this.trocarFoto(foto, { ...foto, id });
      } catch (erro) {
        const { codigo, mensagem } = lerErro(erro);
        if (codigo !== 'FOTO_INVALIDA') throw erro;
        this.trocarFoto(foto, paraFormulario(this.perfil.value()!).foto);
        this.recusaDaFoto.set(mensagem);
        return false;
      }
    }
    return true;
  }

  private trocarFoto(atual: FotoEscolhida, nova: FotoEscolhida | null): void {
    this.dados.update((dados) => (dados.foto === atual ? { ...dados, foto: nova } : dados));
  }
}
