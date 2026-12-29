import { FOTO } from '../imoveis/imovel.exemplo';
import { Candidato, ImovelDoCandidato } from './candidatos.query';

type ImovelDaApi = ImovelDoCandidato & { __typename: 'Imovel' };
type CandidatoDaApi = Candidato & { __typename: 'Candidato' };

/** Os exemplos dos critérios de aceite da spec 007, como a API devolve. */
export const CASA: ImovelDaApi = {
  __typename: 'Imovel',
  id: 'casa',
  tipo: 'CASA',
  cep: '88063000',
  logradouro: 'Rua das Gaivotas',
  numero: '10',
  complemento: null,
  bairro: 'Campeche',
  cidade: 'Florianópolis',
  uf: 'SC',
  valorAluguel: '3200.00',
  ativo: true,
  fotos: [FOTO],
};

export const APARTAMENTO: ImovelDaApi = {
  __typename: 'Imovel',
  id: 'apartamento',
  tipo: 'APARTAMENTO',
  cep: '01310000',
  logradouro: 'Avenida Paulista',
  numero: '900',
  complemento: 'Apto 31',
  bairro: 'Bela Vista',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1850.50',
  ativo: false,
  fotos: [],
};

export const RITA: CandidatoDaApi = {
  __typename: 'Candidato',
  id: 'rita-casa',
  nome: 'Rita Lima',
  telefone: '31999990000',
  email: 'rita@example.com',
  mensagem: null,
  criadoEm: '2026-12-25T14:20:00.000Z',
  novo: false,
  temConta: false,
  imovel: CASA,
};

export const JOSE: CandidatoDaApi = {
  __typename: 'Candidato',
  id: 'jose-casa',
  nome: 'José Reis',
  telefone: '4833330000',
  email: 'jose@example.com',
  mensagem: 'Aceita gato?',
  criadoEm: '2026-12-24T09:05:00.000Z',
  novo: false,
  temConta: false,
  imovel: CASA,
};

export const RITA_NO_APARTAMENTO: CandidatoDaApi = {
  ...RITA,
  id: 'rita-apartamento',
  criadoEm: '2026-12-20T10:00:00.000Z',
  imovel: APARTAMENTO,
};
