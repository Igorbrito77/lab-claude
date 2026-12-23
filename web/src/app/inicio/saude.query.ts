import { gql } from 'apollo-angular';

export interface SaudeResposta {
  saude: { api: boolean; banco: boolean };
}

export const SAUDE = gql<SaudeResposta, Record<string, never>>`
  query Saude {
    saude {
      api
      banco
    }
  }
`;
