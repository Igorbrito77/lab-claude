import { gql } from 'apollo-angular';
import { Com } from './conversas.query';

interface ConversaIniciada {
  /** O id dela. */
  iniciada: string;
}
interface PrimeiraMensagem {
  id: string;
  dados: { texto: string };
}

/** O `id` é do imóvel ou do pedido do candidato. */
export const INICIAR_CONVERSA = {
  proprietario: gql<ConversaIniciada, PrimeiraMensagem>`
    mutation IniciarConversaComProprietario($id: ID!, $dados: DadosMensagemInput!) {
      iniciada: iniciarConversaComProprietario(imovelId: $id, dados: $dados)
    }
  `,
  candidato: gql<ConversaIniciada, PrimeiraMensagem>`
    mutation IniciarConversaComCandidato($id: ID!, $dados: DadosMensagemInput!) {
      iniciada: iniciarConversaComCandidato(candidatoId: $id, dados: $dados)
    }
  `,
} satisfies Record<Com, unknown>;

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
