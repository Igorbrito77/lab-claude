import type { DadosInteresseInput } from '../interesse/dto/dados-interesse.input.js';
import type { DadosImovelInput } from '../imovel/dto/dados-imovel.input.js';

/**
 * Quem a aplicação já traz pronto. Tudo é fictício: as ruas não existem, os e-mails são do domínio
 * example.com, e celular que começa com 90000 não é de ninguém.
 */
export interface ProprietarioDeExemplo {
  nome: string;
  email: string;
  telefone?: string;
  apresentacao?: string;
  /**
   * Quantos dias antes do imóvel mais antigo que já existir, ou de agora, se não houver nenhum. Zero é agora.
   */
  diasDeCadastro: number;
  /** Do mais antigo para o mais recente: na listagem, o último daqui aparece primeiro. */
  imoveis: ImovelDeExemplo[];
}

/** As fotos são arquivos de `api/exemplos/fotos/`, e a primeira é a capa. */
export interface ImovelDeExemplo extends Omit<DadosImovelInput, 'fotos'> {
  fotos: string[];
  candidatos?: CandidatoDeExemplo[];
}

export interface CandidatoDeExemplo extends DadosInteresseInput {
  horasAtras: number;
  /** Sem isto, ainda conta no sino. */
  visto?: boolean;
}
