import { gql } from 'apollo-angular';

export const INICIAR_CONVERSA = gql<
  { iniciarConversa: string },
  { imovelId: string; dados: { texto: string } }
>`
  mutation IniciarConversa($imovelId: ID!, $dados: DadosMensagemInput!) {
    iniciarConversa(imovelId: $imovelId, dados: $dados)
  }
`;

/** Tudo até a mensagem `ate`. Devolve quantas continuam não lidas, somando todas as conversas. */
export const MARCAR_CONVERSA_COMO_LIDA = gql<
  { marcarConversaComoLida: number },
  { conversaId: string; ate: number }
>`
  mutation MarcarConversaComoLida($conversaId: ID!, $ate: Int!) {
    marcarConversaComoLida(conversaId: $conversaId, ate: $ate)
  }
`;

export const ENVIAR_MENSAGEM = gql<
  { enviarMensagem: boolean },
  { conversaId: string; dados: { texto: string } }
>`
  mutation EnviarMensagem($conversaId: ID!, $dados: DadosMensagemInput!) {
    enviarMensagem(conversaId: $conversaId, dados: $dados)
  }
`;
