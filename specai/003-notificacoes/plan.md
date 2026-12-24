# Plano 003: Notificações do proprietário

Status: em planejamento
Spec: `specai/003-notificacoes/spec.md`

## Antes de começar
- **A fase 8 da 002 está sem commit neste branch.** O ideal é commitá-la antes, porque esta feature altera alguns dos mesmos arquivos (`interesse.entity.ts`, `interesse.resolver.ts`, `migrations/index.ts`).
- **A API em execução aplica a migration assim que ela é registrada**, no banco de desenvolvimento. A fase 1 começa com uma cópia dele.
- Nenhuma variável nova no `.env` e nenhuma dependência nova.

## Impacto

### Banco
Uma migration, sem tabela nova (D1).

| Tabela | Coluna | Tipo | Observação |
|---|---|---|---|
| `interesse` | `lido_em` | timestamptz | nula enquanto a notificação não foi lida |

A migration preenche `lido_em` nos interesses que já existem (RN15).

### API
```graphql
# Só o proprietário logado, e só os imóveis dele
notificacoes: [Notificacao!]!                          # as 20 mais recentes, da mais nova para a mais antiga
notificacoesNaoLidas: Int!                             # todas, não só as 20 da lista
marcarNotificacoesComoLidas(ids: [ID!]!): Int!         # devolve quantas continuam não lidas

type Notificacao {
  id: ID!              # o mesmo id do candidato
  imovelId: ID!
  nome: String!        # do candidato
  tipo: TipoImovel!    # do imóvel
  bairro: String!      # do imóvel
  criadaEm: DateTime!
  lida: Boolean!
}
```
`Candidato` ganha `lido: Boolean!`, para a tela saber quais marcar.

Nenhum código de erro novo. Sem login, as três respondem `NAO_AUTENTICADO`. Id de notificação de outro proprietário, ou que não existe, é ignorado: a resposta não revela se ele existe.

### Front
| Onde | Mudança |
|---|---|
| Cabeçalho | Botão de sino com contador, no canto direito, depois de "Sair". Abre a lista logo abaixo |
| `/meus-imoveis/:id/candidatos` | Marca como lidos os candidatos mostrados e recarrega quando o clique vem dela mesma |
| Sessão | A recusa de uma verificação automática encerra a sessão sem trocar de tela |

Nenhuma rota nova.

### Invariantes tocadas (skill `aluguel`)
- **5 (não apagar):** marcar como lida só preenche `lido_em`. Não há operação que apague notificação ou interesse.
- **1 a 4 e 6:** dependem de contrato, cobrança e dinheiro, e não são tocadas.

## Decisões técnicas
- **D1 - A notificação é o próprio interesse, com `lido_em`.** Hoje só o interesse gera aviso, e cada um gera exatamente um. Assim não existe interesse sem notificação nem o contrário (RN04), e interesse recusado não deixa rastro. Limite: se outro evento passar a notificar, será preciso criar uma tabela própria.
- **D2 - A tela marca como lidos os ids que mostrou, e não "tudo do imóvel até agora".** Um interesse que chegue entre a consulta e a marcação continua não lido (RN09). Marcar por data teria a mesma falha, porque o banco guarda microssegundos e o navegador só milissegundos.
- **D3 - Leitura é uma mutation à parte.** A consulta `candidatos` não grava nada. Se a marcação falhar, a lista aparece normalmente e as notificações continuam não lidas até a próxima abertura.
- **D4 - Verificação a cada 5 segundos, só do número.** Metade do prazo da RN05, para sobrar tempo de resposta. É uma contagem por vez: se a API demorar, a próxima espera. A lista só é buscada quando o botão é aberto.
- **D5 - Aba escondida não verifica.** O navegador já atrasa os relógios de abas em segundo plano, e ninguém está vendo o número. Ao voltar para a aba, a verificação é imediata.
- **D6 - A verificação automática se identifica no contexto do Apollo.** O `linkDeSessaoEncerrada` hoje leva ao login em qualquer `NAO_AUTENTICADO`. Com a marca, ele só limpa a sessão, e a tela fica onde está (RN14). As outras chamadas não mudam.
- **D7 - Clique para a tela que já está aberta pede a atualização dela.** O Angular ignora a navegação para o mesmo endereço, e recarregar a rota não refaz a consulta, porque o componente é reaproveitado. O `NotificacoesService` avisa, e a tela de candidatos chama `consulta.reload()`.
- **D8 - Cada notificação é um link de verdade.** Funciona com teclado, leitor de tela e "abrir em nova aba". A lista fecha com Esc, com clique fora e ao escolher uma.

## Fases

### Fase 1: API de notificações
> Atende: RN02, RN04, RN06, RN09, RN10, RN11, RN12, RN15

- [ ] Cópia do banco de desenvolvimento com `pg_dump`, fora do repositório
- [ ] `api/src/interesse/interesse.entity.ts`: `lidoEm`, fora do contrato; `interesse.resolver.ts`: campo `lido` em `Candidato`
- [ ] Migration `MarcaInteresseLido`: gerar, completar com o preenchimento dos interesses existentes, ler o SQL e só então registrar no `index.ts`
- [ ] `api/src/notificacao/`: tipo `Notificacao`, service, resolver e módulo, registrado no `app.module.ts`; ids validados como uuid
- [ ] O dono vai na própria gravação do `UPDATE`, e não em uma consulta antes (RN11). Notificação já lida mantém a data da primeira leitura
- [ ] Testes e2e em `api/test/notificacao.e2e-spec.ts`: CA05, CA11, CA12, CA13 e a parte de API de CA04, CA06 e CA08; e um interesse que chega depois da consulta continua não lido (RN09)
- [ ] `sessao.e2e-spec.ts` (CA02) e `imovel.e2e-spec.ts`: as listas de operações ganham as três novas
- [ ] Migration testada em banco temporário com interesses já gravados (CA16), revertida e reaplicada
- [ ] `./scripts/check.sh api` verde

### Fase 2: Botão com contador
> Atende: RN01, RN02, RN03, RN05, RN13, RN14

- [ ] `web/src/app/notificacoes/`: `notificacoes.query.ts` e `notificacoes.service.ts`, com o número em `signal` e a verificação ligada só enquanto há proprietário logado (D4, D5). Sair ou trocar de conta zera o número
- [ ] `web/src/app/notificacoes/botao/`: sino em SVG no próprio template, contador até "99+" e nome para leitor de tela com a quantidade
- [ ] `app.html`: botão depois de "Sair", dentro do bloco de quem está logado
- [ ] `sessao-encerrada.ts` e `sessao.service.ts`: encerrar sem navegar quando o pedido é automático (D6)
- [ ] Testes: CA01, CA03, CA04, CA14 e CA15, com relógio simulado; aba escondida não consulta e volta a consultar ao aparecer; o CA07 da 002 continua passando sem mudança
- [ ] `./scripts/check.sh web` verde

### Fase 3: Lista, clique e leitura
> Atende: RN06, RN07, RN08, RN09, RN10, RN12

- [ ] `notificacoes/botao/`: lista com carregando, vazio, erro com "Tentar de novo" e sucesso; não lidas em destaque por mais que a cor; fecha com Esc, clique fora e escolha
- [ ] `notificacoes.mutation.ts` e service: marcar como lidas, atualizar o número com a resposta e descartar a verificação que estava no caminho, para o número antigo não voltar
- [ ] `imoveis/candidatos/`: `lido` na consulta; depois de mostrar a lista, marca só os não lidos, e não chama a API se não houver nenhum; recarrega a pedido do service (D7)
- [ ] Testes: CA06, CA07, CA08, CA09 e CA10; falha ao marcar não atrapalha a lista (D3)
- [ ] `./scripts/check.sh web` verde

### Fase 4: Conferência final
> Atende: o fluxo completo

- [ ] No navegador, com duas sessões: o visitante envia interesse, o número muda na tela do Pancho em até 10 segundos (CA04), e o clique leva ao candidato no topo
- [ ] Clique com a tela de candidatos já aberta (CA09) e sessão vencida durante o cadastro (CA15)
- [ ] Capturas de tela com 1280 px e 375 px: botão no canto superior direito e lista sem rolagem horizontal
- [ ] `README.md`: notificações na lista de features
- [ ] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01, CA03, CA14, CA15 | | fase 2 |
| CA02, CA05, CA11, CA12, CA13 | fase 1 | |
| CA04 | fase 1 | fase 2, e manual na fase 4 |
| CA06, CA08 | fase 1 | fase 3 |
| CA07, CA10 | | fase 3 |
| CA09 | | fase 3, e manual na fase 4 |
| CA16 | fase 1, manual, em banco temporário | |

O CA16 não tem teste automatizado porque o banco de teste já sobe com todas as migrations aplicadas.

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: navegação para o mesmo endereço não recarrega a tela (D7), pedido automático não pode levar ao login (D6), marcar por id e não por data (D2).

Ressalvas aceitas:
-
