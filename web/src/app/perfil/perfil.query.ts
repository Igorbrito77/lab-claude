import { gql } from 'apollo-angular';
import { Foto } from '../imoveis/imovel.model';

/** Os dados do proprietário logado, como só ele vê. */
export interface Perfil {
  nome: string;
  email: string;
  /** DDD e número, só dígitos. */
  telefone: string | null;
  apresentacao: string | null;
  foto: Foto | null;
}

export const CAMPOS_DO_PERFIL = gql`
  fragment CamposDoPerfil on Perfil {
    nome
    email
    telefone
    apresentacao
    foto {
      id
      url
    }
  }
`;

export const MEU_PERFIL = gql<{ meuPerfil: Perfil }, Record<string, never>>`
  query MeuPerfil {
    meuPerfil {
      ...CamposDoPerfil
    }
  }
  ${CAMPOS_DO_PERFIL}
`;
