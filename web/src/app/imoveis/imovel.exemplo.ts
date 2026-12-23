import { Imovel } from './imovel.model';

/**
 * Imóvel usado nos testes, como a API devolve. Sem o `__typename`, o Apollo descarta em silêncio os
 * campos que vêm do fragmento.
 */
export const IMOVEL: Imovel & { __typename: 'Imovel' } = {
  __typename: 'Imovel',
  id: 'a1',
  tipo: 'APARTAMENTO',
  cep: '01000000',
  logradouro: 'Rua São João',
  numero: '10',
  complemento: 'Apto 2',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
  valorAluguel: '1234.10',
  quartos: 2,
  areaM2: '72.50',
  descricao: null,
  ativo: true,
};
