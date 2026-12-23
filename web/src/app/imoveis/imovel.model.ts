/** Tipos do contrato em `api/schema.gql`. */
export type TipoImovel = 'CASA' | 'APARTAMENTO' | 'SALA_COMERCIAL' | 'TERRENO';
export type SituacaoImovel = 'ATIVO' | 'INATIVO';

export interface DadosImovel {
  tipo: TipoImovel;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  /** Decimal em texto, com ponto. Dinheiro nunca vira number. */
  valorAluguel: string;
  quartos: number | null;
  areaM2: string | null;
  descricao: string | null;
}

export interface Imovel extends DadosImovel {
  id: string;
  ativo: boolean;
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
