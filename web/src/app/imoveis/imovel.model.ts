/** Tipos do contrato em `api/schema.gql`. */
export type TipoImovel = 'CASA' | 'APARTAMENTO' | 'SALA_COMERCIAL' | 'TERRENO';
export type SituacaoImovel = 'ATIVO' | 'INATIVO';

export interface Foto {
  id: string;
  /** Caminho na própria origem. */
  url: string;
}

/** O que qualquer pessoa vê de um imóvel ativo. */
export interface Anuncio {
  id: string;
  tipo: TipoImovel;
  bairro: string;
  cidade: string;
  uf: string;
  /** Decimal em texto, com ponto. Dinheiro nunca vira number. */
  valorAluguel: string;
  quartos: number | null;
  areaM2: string | null;
  descricao: string | null;
  /** Na ordem da galeria: a primeira é a capa. */
  fotos: Foto[];
}

/** Quem anuncia o imóvel, como qualquer pessoa vê. */
export interface ProprietarioDoAnuncio {
  nome: string;
  /** DDD e número, só dígitos. */
  telefone: string | null;
  apresentacao: string | null;
  foto: Foto | null;
  /** Data e hora do cadastro do primeiro imóvel. */
  anunciaDesde: string;
  imoveisAtivos: number;
}

/** O anúncio na tela do imóvel. */
export interface AnuncioAberto extends Anuncio {
  logradouro: string;
  numero: string;
  /** Se o imóvel é do proprietário logado. */
  meu: boolean;
  proprietario: ProprietarioDoAnuncio;
}

/** O imóvel como só o dono vê, com o endereço completo. */
export interface Imovel extends Anuncio {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  ativo: boolean;
}

/** Município com imóvel em uma listagem, e os bairros dele que têm. */
export interface Municipio {
  cidade: string;
  uf: string;
  bairros: string[];
}

/** O que a API recebe no cadastro e na edição. */
export interface DadosImovel extends Omit<Imovel, 'id' | 'ativo' | 'fotos'> {
  /** Ids das fotos já enviadas, na ordem da galeria. */
  fotos: string[];
}

export const UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

export const ROTULOS_DE_TIPO: Record<TipoImovel, string> = {
  CASA: 'Casa',
  APARTAMENTO: 'Apartamento',
  SALA_COMERCIAL: 'Sala comercial',
  TERRENO: 'Terreno',
};
