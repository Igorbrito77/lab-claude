import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { violaUnicidade } from '../database/erros.js';
import { FotoService } from '../foto/foto.service.js';
import { Imovel } from '../imovel/imovel.entity.js';
import type { DadosCadastroInput } from './dto/dados-cadastro.input.js';
import type { DadosPerfilInput } from './dto/dados-perfil.input.js';
import type { PerfilPublico } from './perfil-publico.model.js';
import type { Perfil } from './perfil.model.js';
import { Proprietario, UQ_PROPRIETARIO_EMAIL } from './proprietario.entity.js';
import { EmailJaCadastrado } from './proprietario.erros.js';
import { gerarHash } from './senha.js';

@Injectable()
export class ProprietarioService {
  constructor(
    @InjectRepository(Proprietario)
    private readonly proprietarios: Repository<Proprietario>,
    @InjectRepository(Imovel) private readonly imoveis: Repository<Imovel>,
    private readonly fotoService: FotoService,
  ) {}

  async cadastrar({
    nome,
    email,
    senha,
    telefone,
  }: DadosCadastroInput): Promise<Proprietario> {
    const conta = this.proprietarios.create({
      nome,
      email: email.toLowerCase(),
      telefone: telefone ?? null,
      senhaHash: await gerarHash(senha),
    });
    try {
      await this.proprietarios.insert(conta);
    } catch (erro) {
      // Quem decide é a restrição única do banco, o que vale também para envios simultâneos (RN04 da
      // spec 006) e para conta que ainda não tem senha.
      if (violaUnicidade(erro, UQ_PROPRIETARIO_EMAIL)) {
        throw new EmailJaCadastrado();
      }
      throw erro;
    }
    return conta;
  }

  async buscarPerfil(id: string): Promise<Perfil> {
    const [{ nome, email, telefone, apresentacao }, foto] = await Promise.all([
      this.proprietarios.findOneByOrFail({ id }),
      this.fotoService.buscarDePerfil(id),
    ]);
    return { nome, email, telefone, apresentacao, foto };
  }

  /** Só para quem tem imóvel cadastrado: sem nenhum, não há desde quando anuncia. */
  async buscarPerfilPublico(id: string): Promise<PerfilPublico> {
    const [{ nome, telefone, apresentacao, foto }, anuncios] =
      await Promise.all([
        this.buscarPerfil(id),
        this.imoveis
          .createQueryBuilder('imovel')
          .select('min(imovel.criadoEm)', 'desde')
          .addSelect('count(*) FILTER (WHERE imovel.ativo)::int', 'ativos')
          .where('imovel.proprietarioId = :id', { id })
          .getRawOne<{ desde: Date; ativos: number }>(),
      ]);
    return {
      nome,
      telefone,
      apresentacao,
      foto,
      anunciaDesde: anuncios!.desde,
      imoveisAtivos: anuncios!.ativos,
    };
  }

  /** Substitui todos os dados: o opcional não enviado fica vazio. */
  async editarPerfil(
    id: string,
    { nome, telefone, apresentacao, foto }: DadosPerfilInput,
  ): Promise<Perfil> {
    await this.proprietarios.manager.transaction(async (manager) => {
      // Vem antes da foto: a trava desta linha põe em fila duas edições simultâneas do mesmo perfil.
      await manager.update(
        Proprietario,
        { id },
        {
          nome,
          telefone: telefone ?? null,
          apresentacao: apresentacao ?? null,
        },
      );
      await this.fotoService.usarNoPerfil(manager, id, foto ?? null);
    });
    return this.buscarPerfil(id);
  }
}
