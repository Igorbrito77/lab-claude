import { gql } from 'apollo-angular';
import { CAMPOS_DO_PERFIL, Perfil } from './perfil.query';

export interface DadosPerfil extends Omit<Perfil, 'email' | 'foto'> {
  /** Id da foto já enviada. */
  foto: string | null;
}

export const EDITAR_PERFIL = gql<{ editarPerfil: Perfil }, { dados: DadosPerfil }>`
  mutation EditarPerfil($dados: DadosPerfilInput!) {
    editarPerfil(dados: $dados) {
      ...CamposDoPerfil
    }
  }
  ${CAMPOS_DO_PERFIL}
`;
