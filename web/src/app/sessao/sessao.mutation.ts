import { gql } from 'apollo-angular';
import { Proprietario } from './sessao.query';

export interface Credenciais {
  email: string;
  senha: string;
}

export const ENTRAR = gql<{ entrar: Proprietario }, { dados: Credenciais }>`
  mutation Entrar($dados: CredenciaisInput!) {
    entrar(dados: $dados) {
      id
      nome
    }
  }
`;

export interface DadosCadastro extends Credenciais {
  nome: string;
  telefone: string | null;
}

export const CADASTRAR = gql<{ cadastrarProprietario: Proprietario }, { dados: DadosCadastro }>`
  mutation CadastrarProprietario($dados: DadosCadastroInput!) {
    cadastrarProprietario(dados: $dados) {
      id
      nome
    }
  }
`;

export const SAIR = gql<{ sair: boolean }, Record<string, never>>`
  mutation Sair {
    sair
  }
`;
