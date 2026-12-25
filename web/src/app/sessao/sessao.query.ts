import { gql } from 'apollo-angular';

export interface Proprietario {
  id: string;
  nome: string;
}

export const EU = gql<{ eu: Proprietario | null }, Record<string, never>>`
  query Eu {
    eu {
      id
      nome
    }
  }
`;
