import { Anuncio, AnuncioAberto, Imovel, ProprietarioDoAnuncio } from './imovel.model';

export const FOTO = { __typename: 'Foto', id: 'f1', url: '/fotos/f1' };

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
  fotos: [FOTO],
};

/** O mesmo imóvel, como o visitante vê. */
export const ANUNCIO: Anuncio & { __typename: 'Anuncio' } = {
  __typename: 'Anuncio',
  id: IMOVEL.id,
  tipo: IMOVEL.tipo,
  bairro: IMOVEL.bairro,
  cidade: IMOVEL.cidade,
  uf: IMOVEL.uf,
  valorAluguel: IMOVEL.valorAluguel,
  quartos: IMOVEL.quartos,
  areaM2: IMOVEL.areaM2,
  descricao: IMOVEL.descricao,
  fotos: IMOVEL.fotos,
};

/** Só com o que todo proprietário tem. */
export const PROPRIETARIO: ProprietarioDoAnuncio & { __typename: 'PerfilPublico' } = {
  __typename: 'PerfilPublico',
  nome: 'Pancho',
  telefone: null,
  apresentacao: null,
  foto: null,
  // Dia 15, para o mês ser o mesmo em qualquer fuso.
  anunciaDesde: '2026-11-15T12:00:00.000Z',
  imoveisAtivos: 1,
};

/** O mesmo anúncio, na tela do imóvel. */
export const ANUNCIO_ABERTO: AnuncioAberto & { __typename: 'Anuncio' } = {
  ...ANUNCIO,
  logradouro: IMOVEL.logradouro,
  numero: IMOVEL.numero,
  meu: false,
  proprietario: PROPRIETARIO,
};
