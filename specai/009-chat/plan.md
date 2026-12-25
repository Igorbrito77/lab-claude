# Plano 009: Conversa com o proprietário

Status: aprovado
Spec: `specai/009-chat/spec.md`

## Antes de começar
- **A 008 precisa estar concluída e na `main`.** Ela muda o sino, "Candidatos" e as listagens, e traz `PaginaDe`, `paginar` e `app-paginacao`, usados aqui. Branch `feature/009-chat`, a partir da `main`.
- **A API em execução aplica a migration assim que ela é registrada**, no banco de desenvolvimento. A fase 1 começa com uma cópia dele.
- Nenhuma dependência nova e nenhuma variável no `.env`.

## Impacto

### Banco
Uma migration, com duas tabelas novas. Nenhuma tabela existente muda.

| Tabela | Coluna | Observação |
|---|---|---|
| `conversa` | `id`, `imovel_id`, `criada_em` | |
| | `dono_id`, `interessado_id` | as duas contas, fixas desde o começo (D2) |
| | `ultimo_numero`, `ultima_mensagem_em` | número e hora da última mensagem (D1); a hora ordena a lista |
| | `lida_pelo_dono`, `lida_pelo_interessado` | até que número cada um leu, 0 no começo (D3) |
| `mensagem` | `id`, `conversa_id`, `numero`, `autor_id`, `texto`, `criada_em` | `texto` com até 1000 caracteres |

| Restrição ou índice | Para |
|---|---|
| Única em `conversa (imovel_id, interessado_id)` | RN05. Serve também de índice para `imovel_id` |
| `CHECK (dono_id <> interessado_id)` | RN06 |
| Única em `mensagem (conversa_id, numero)` | Ordem sem repetição. Serve também de índice para o histórico |
| Índices em `conversa (dono_id)` e `conversa (interessado_id)` | Contagem do ícone, que roda a cada 5 segundos, e lista |
| Índice em `mensagem (autor_id, criada_em)` | Limite por minuto, conferido a cada envio |

### API
Todas exigem login e só alcançam as conversas de quem pede.
```graphql
conversas(pagina: Int! = 1): PaginaDeConversas!       # 10 por página, no formato das listas da 008
conversa(id: ID!): Conversa!
conversaSobreImovel(imovelId: ID!): ID                # a que a pessoa começou sobre o imóvel, ou nulo
mensagens(conversaId: ID!, antesDe: Int, depoisDe: Int): [Mensagem!]!   # até 30, da mais antiga à mais nova
mensagensNaoLidas: Int!                               # de todas as conversas

iniciarConversa(imovelId: ID!, dados: DadosMensagemInput!): ID!         # se já existir, a mensagem entra nela
enviarMensagem(conversaId: ID!, dados: DadosMensagemInput!): Boolean!
marcarConversaComoLida(conversaId: ID!, ate: Int!): Int!                # devolve quantas continuam não lidas, no total

type Conversa { id: ID!  outro: Participante!  imovel: ImovelDaConversa!  ultimaMensagem: UltimaMensagem!  naoLidas: Int! }
type Participante { nome: String!  foto: Foto }       # sem id, e-mail nem telefone (RN27)
type ImovelDaConversa { id  tipo  bairro  cidade  ativo  capa: Foto }
type UltimaMensagem { trecho: String!  criadaEm: DateTime!  minha: Boolean! }   # trecho: os 120 primeiros caracteres
type Mensagem { numero: Int!  texto: String!  criadaEm: DateTime!  minha: Boolean! }
input DadosMensagemInput { texto: String! }
```
`mensagens` sem `antesDe` nem `depoisDe` devolve as 30 mais novas. Os dois juntos são recusados.

| Código | Quando |
|---|---|
| `CONVERSA_NAO_ENCONTRADA` (novo) | Não existe, é de outras pessoas ou o id é malformado: a resposta é a mesma |
| `CONVERSA_NO_PROPRIO_IMOVEL` (novo) | O dono tenta começar uma no próprio imóvel |
| `MUITAS_MENSAGENS` (novo) | Passou de 20 no último minuto |
| `IMOVEL_INDISPONIVEL`, `DADOS_INVALIDOS`, `NAO_AUTENTICADO` | Já existem |

### Front
| Onde | Mudança |
|---|---|
| `/imoveis/:id` | "Conversar com o proprietário", como botão secundário, ao lado de "Alugar" |
| `/imoveis/:id/conversa` (nova) | Conversa ainda sem mensagens. Se já existir uma, leva a ela; se o imóvel for da pessoa, leva à tela dele |
| `/conversas/:id` (nova) | A conversa |
| `/conversas` (nova) | A lista, com a página no endereço |
| `/entrar` e `/cadastro` | Explicam o motivo e voltam à conversa (D8). Textos sem "só para quem anuncia" |
| Cabeçalho | Ícone de conversas com contador, antes do sino |

### Volume e limites
Medido em 25/12/2026, em um Postgres 17 descartável de 1 GB, com 100 mil conversas e 2 milhões de mensagens.

| O que cresce | Limite | Medição |
|---|---|---|
| Conversas | 10 por página, fixo na API | Conta com 2 mil conversas: 0,9 ms na primeira página e 1,2 ms na última, pelo SQL do TypeORM, com 50 mil conversas e 1 milhão de mensagens |
| Mensagens de uma conversa | 30 por consulta, fixo na API | 0,03 ms |
| Contagem de não lidas | Devolve só um número | Conta com 26 conversas: 0,09 ms, contra 7 ms sem os índices. Com 2 mil: 6 ms |
| Envios por conta | 20 por minuto | 0,03 ms para conferir, contra 44 ms sem o índice |
| Texto da mensagem | 1000 caracteres | |

O contador vai no pedido que o sino já faz a cada 5 segundos. Só com a tela à vista há mais um: a conversa aberta, a cada 3, ou a lista aberta, a cada 5.

A spec 010, ainda em rascunho, prevê um banco que dorme depois de 5 minutos sem uso. A conversa não muda isso: com login e a aba à vista, o sino já o mantém acordado, e com a aba escondida nenhum dos dois pergunta.

### Invariantes tocadas
- **`aluguel` 5 (não apagar):** nenhuma operação altera nem apaga mensagem ou conversa (RN14). Só mudam os números de leitura e os da última mensagem. As outras dependem de contrato, cobrança e dinheiro, e não são tocadas.
- **`backend` 9 (dado privado):** aqui são dois donos. Toda consulta e gravação leva a conta logada na própria condição, como `dono_id` ou `interessado_id`, ou na da conversa conferida antes na mesma transação.
- **`backend` 10 e 11:** listas com limite e desempate por `id`, e dados da lista carregados em lote (D7).
- **`backend` 12:** as gravações usam só o `manager` da transação.
- **`frontend` 6:** o endereço leva só o id do imóvel ou da conversa. Nome e texto ficam fora.

## Decisões técnicas

### Mensagens
- **D1 - Cada mensagem tem um número de ordem dentro da conversa: 1, 2, 3.** A tela pergunta "o que veio depois da 41?". Por data isso perde mensagem: a hora gravada é a do início da transação, e uma que começou antes pode terminar depois de a tela já ter passado dela. Em um teste forçado, com 8 envios simultâneos, o leitor por data perdeu 4768 de 7510; por número, nenhuma de 947. O número também resolve o histórico (`antesDe`) e diz se há anteriores: só não há quando a primeira mostrada é a 1.
- **D2 - Os dois participantes ficam gravados na conversa.** O dono também poderia sair do imóvel, mas assim quem pode ler é conferido em uma tabela só, com índice. Hoje nenhum imóvel troca de dono; se um dia trocar, o novo não lê as conversas do anterior.
- **D3 - A leitura é "até que número cada um leu", e não uma data em cada mensagem.** Marcar é uma gravação, por maior que seja a conversa, e inclui as que não foram carregadas (RN20). O número nunca diminui nem passa da última mensagem, então a que chega depois da consulta continua não lida.
- **D4 - Todo envio trava na mesma ordem: a conta, o imóvel (só no começo) e a conversa.** A trava da conta faz o limite por minuto valer com envios simultâneos: em 100, passaram exatamente 20; sem ela, 27. A da conversa garante a numeração. O modo é `for_no_key_update`: com `pessimistic_write`, duas pessoas começando conversa uma no imóvel da outra travavam entre si (10 deadlocks em 43 tentativas, contra nenhum em 36 mil).
- **D5 - O começo tenta criar a conversa e ignora se ela já existir; depois trava e numera como qualquer envio.** Quem decide é a restrição única. No teste, 10 primeiras mensagens ao mesmo tempo viraram uma conversa, numeradas de 1 a 10. O imóvel é travado como no interesse, para não ser inativado no meio.
- **D6 - O limite por minuto é contado no banco.** Um contador na memória da API zeraria a cada reinício e exigiria uma peça nova.
- **D7 - Uma função só monta `Conversa`, para uma ou para dez.** Ela junta os ids e busca em lote contas, fotos de perfil, imóveis, capas, últimas mensagens e não lidas. A foto do imóvel é só a capa. A lista busca primeiro os 10 ids da página e só depois os detalhes: em uma consulta só, o TypeORM juntava as relações antes do limite, lia tabelas inteiras e levava 8,8 ms.

### Telas
- **D8 - O login volta por um endereço em `voltar`, conferido contra uma lista fixa.** `/entrar?voltar=/imoveis/ID/conversa` funciona ao recarregar e ao passar do login ao cadastro. Só valem os dois formatos de conversa, com um id válido. Qualquer outro valor é ignorado, para ninguém montar um link que leve a pessoa a outro lugar depois do login. Uma função faz a conferência, e a usam `exigirLogin`, `SessaoService.encerrada`, `Entrar` e `Cadastro`.
- **D9 - Mensagem entra na tela por um caminho só: a consulta do que veio depois da última mostrada.** Depois de enviar, a tela pergunta na hora, em vez de acrescentar a própria mensagem. Assim a do outro, gravada um instante antes, não é pulada nem sai de ordem. Se vierem 30, pergunta de novo em seguida.
- **D10 - A conversa pergunta a cada 3 segundos, só com a aba à vista e com login.** Sobra tempo para o prazo de 5 (RN18). As regras são as do sino: uma consulta por vez, prazo de espera, falha ignorada, `EM_SEGUNDO_PLANO` e consulta imediata ao voltar para a aba. Quando a sessão acaba, ela para.
- **D11 - Um `ContagensService` pergunta pelos dois números em um pedido só.** Hoje isso está dentro do `NotificacoesService`. A verificação passa para o serviço novo, e o sino e o ícone leem dele. Marcar como lido continua descartando a resposta que estava no caminho.
- **D12 - A lista de conversas aberta pergunta de novo a cada 5 segundos** (RN23), com as regras da D10. Os itens atuais ficam na tela até os novos chegarem. A primeira versão só buscava quando o número de não lidas mudava, e a revisão de aceite mostrou que isso perde atualização: se uma conversa é lida e outra recebe mensagem no mesmo intervalo, ou se a pessoa responde por outro aparelho, o número não muda.
- **D13 - As mensagens rolam em uma área própria, com o campo sempre visível.** Ao trazer as anteriores, a tela soma a altura que entrou à posição da rolagem. "Está no fim" admite uma folga pequena; fora dela, aparece "Nova mensagem". A área recebe foco, para rolar pelo teclado. Se ela encolher, por um aviso no campo ou com o celular girado, quem estava no fim continua nele. O leitor de tela é avisado por um texto à parte, senão leria também as anteriores ao carregá-las.
- **D14 - O ícone fica antes do sino, que continua no fim do cabeçalho.** É o que o teste do CA01 da 003 confere. O número em vermelho vira uma peça, `app-contador`, usada pelos dois. Em 320 px sobram uns 27 px, pela conta dos estilos atuais. O espaço do nome da pessoa, em `app.scss`, diminui a largura do ícone.

## Fases
A aplicação funciona ao fim de todas. O botão só aparece na fase 3, com a conversa pronta.

### Fase 1: API de conversas e mensagens
> Atende: RN04, RN05, RN06, RN10, RN11, RN13, RN14, RN15, RN26, RN27, RN28, RN29

- [ ] Cópia do banco de desenvolvimento com `pg_dump`, fora do repositório. Fica para antes de levar a feature ao projeto: tudo foi feito em um ambiente à parte, com outro banco
- [x] `api/src/conversa/`: `conversa.entity.ts`, `mensagem.entity.ts`, erros, `dto/dados-mensagem.input.ts` e módulo, registrado no `app.module.ts`
- [x] Migration `CriaConversa`: gerar, ler o SQL, testar em banco temporário (aplicar, reverter e reaplicar) e só então registrar no `index.ts`
- [x] `conversa.service.ts`: começar e enviar em transação (D4, D5, D6), `mensagens`, `conversa` e `conversaSobreImovel`
- [x] Montagem da `Conversa` em lote (D7), com busca de capas e de fotos de perfil por lista de ids em `api/src/foto/foto.service.ts`
- [x] Testes em `api/test/conversa.e2e-spec.ts`: CA06, CA07, CA10, CA13, CA14 e CA26, e a parte de API de CA05, CA08, CA12, CA24 e CA25
- [x] Testes de envio simultâneo: 10 na mesma conversa, numerados sem falha; 25 da mesma conta, com 20 gravados; e duas contas começando uma no imóvel da outra
- [x] `sessao.e2e-spec.ts` (CA15) e `imovel.e2e-spec.ts`: as listas de operações ganham as novas
- [x] `./scripts/check.sh api` verde

### Fase 2: API de leitura, contagem e lista
> Atende: RN17, RN20, RN21, RN22, RN23, RN26, RN27, RN29

- [x] `marcarConversaComoLida` (D3) e `mensagensNaoLidas`
- [x] `conversas`, com `PaginaDe` e `paginar` da 008, da mensagem mais nova à mais antiga
- [x] Testes: CA16, CA20 e CA21, o que faltou de CA05, CA15, CA24 e CA25, e a leitura em outro login (CA17); `ate` maior que a última não marca a que chega depois, e `ate` menor não desmarca; o sino não muda (RN21)
- [x] Conferir com `EXPLAIN` que as consultas geradas pelo TypeORM usam os índices, em banco descartável
- [x] `./scripts/check.sh api` verde

### Fase 3: Do imóvel à conversa
> Atende: RN01, RN02, RN03, RN07, RN08, RN09, RN10, RN11, RN12, RN13, RN15, RN25, RN28, RN30

- [x] `web/src/app/sessao/`: `voltar` (D8) em `exigir-login.ts`, `sessao.service.ts`, `entrar/` e `cadastro/`, inclusive no link entre as duas telas, com o motivo e os textos da RN03
- [x] `web/src/app/conversas/`: consultas, mutations e service
- [x] `web/src/app/conversas/detalhe/`: a tela, com a pessoa e o imóvel (`assunto/`), as mensagens, "Ver mensagens anteriores" e a área de rolagem (`historico/`, D13)
- [x] `web/src/app/conversas/escrever/`: campo e envio, com Enter e Shift+Enter, usado pelas duas telas. Enter que só confirma um acento ou sugestão do teclado não envia
- [x] `web/src/app/conversas/nova/`: a conversa ainda sem mensagens. Ao enviar, dá lugar a `/conversas/:id` no histórico, para o voltar levar ao imóvel
- [x] `web/src/app/anuncios/detalhe/`: o botão
- [x] Testes: CA01, CA02, CA03, CA04, CA05, CA06, CA08, CA09, CA10, CA11, CA12, CA14 e CA26; a falha ao abrir de CA23; o envio com sessão vencida de CA27; e `voltar` com endereço externo, de outra tela ou com id malformado, que é ignorado
- [x] `./scripts/check.sh web` verde

### Fase 4: Lista e ícone
> Atende: RN16, RN17, RN18, RN21, RN22, RN23, RN24, RN25

- [x] `web/src/app/contagens/`: `ContagensService` (D11). O `NotificacoesService` passa a ler dele, e os testes do sino continuam provando o mesmo
- [x] `web/src/app/comum/contador/`: `app-contador`, tirado do sino (D14)
- [x] `web/src/app/conversas/botao/` e `app.html`: o ícone, com a quantidade no nome lido pelo leitor de tela; larguras em `app.scss`
- [x] `web/src/app/conversas/lista/`: a lista, com `app-paginacao` e atualização (D12)
- [x] Testes: CA15, CA16, CA21 e CA22, e a falha da lista de CA23
- [x] `./scripts/check.sh web` verde

### Fase 5: Conversa que se atualiza
> Atende: RN18, RN19, RN20, RN25, RN30

- [x] `web/src/app/conversas/detalhe/`: verificação a cada 3 segundos (D9, D10), "Nova mensagem" e aviso ao leitor de tela (D13)
- [x] Marcar como lida o que foi mostrado com a aba à vista, e atualizar o ícone com a resposta
- [x] Testes, com relógio simulado: CA17, CA18, CA19 e CA20; mensagem que chega durante o histórico (CA12); falha automática de CA23 e sessão que vence de CA27, com o texto mantido e sem novas consultas
- [x] `./scripts/check.sh web` verde

### Fase 6: Conferência final
> Atende: RN31 e o fluxo completo

- [x] No navegador, em ambiente separado do seu e com duas sessões: CA02, CA03, CA08, CA12, CA17, CA18 e CA19, e também CA06, CA14, CA22, CA23, CA26 e CA27. A rolagem foi conferida em Chromium, Firefox e WebKit
- [x] CA28 com capturas em 1280, 960, 768, 375 e 320 px, e o campo à vista com a janela do celular reduzida a 350 px de altura. O teclado de verdade e a aba escondida do CA19 foram só simulados
- [x] Só com o teclado: do imóvel à conversa, enviar, ver as anteriores e voltar à lista
- [x] Avisos no topo das specs 002, 006 e 007
- [x] `README.md`: a feature na lista e na descrição, que hoje diz que o proprietário responde só por fora
- [x] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01, CA04, CA09, CA11 | | fase 3 |
| CA02, CA03 | | fase 3, e no navegador na fase 6 |
| CA05 | fases 1 e 2 | fase 3 |
| CA06, CA10, CA14, CA26 | fase 1 | fase 3 |
| CA07, CA13 | fase 1 | |
| CA08 | fase 1 | fase 3, e no navegador na fase 6 |
| CA12 | fase 1 | fases 3 e 5, e no navegador na fase 6 |
| CA15 | fases 1 e 2 | fase 4 |
| CA16, CA21 | fase 2 | fase 4 |
| CA17 | fase 2 | fase 5, e no navegador na fase 6 |
| CA18, CA19 | | fase 5, e no navegador na fase 6 |
| CA20 | fase 2 | fase 5 |
| CA22 | | fase 4 |
| CA23 | | fases 3, 4 e 5 |
| CA24, CA25 | fases 1 e 2 | |
| CA27 | | fases 3 e 5 |
| CA28 | | fase 6, no navegador, porque depende de layout |

## Verificação e colheita
- [x] `revisor-aceite`: os 28 critérios atendem. Achou lacunas em RN11, RN23 e RN30, em casos que os critérios não cobrem
- [x] `revisor-invariantes`: reprovou pela invariante 4 da `visual` e fez ressalvas às 9 e 10 da `backend` e à RN30
- [x] Correções, com teste para tudo o que não é só estilo:
  - o contorno de foco volta a aparecer nos blocos da lista e da conversa (`visual` 4);
  - "Ver mensagens anteriores" com a sessão vencida não leva mais ao login, o que apagava o texto (RN30);
  - tela e API contam os caracteres como o banco (RN11). Vale para todo campo de texto da API, em `api/src/comum/campos.ts`: antes, alguns emojis passavam na validação e a gravação falhava;
  - a consulta das mensagens leva a conta logada na própria condição (`backend` 9), pelo mesmo índice: 30 linhas lidas em uma conversa de 60 mil;
  - a lista aberta se atualiza sozinha (RN23, D12)
- [x] `./scripts/check.sh` completo verde depois das correções
- [x] `colhedor`: skills `backend` (com o `escala.md`), `frontend`, `visual` e `aluguel`, esta só em "Estado" e "Conceitos"

Candidatos à colheita: a invariante 9 da skill `backend`, que só prevê um dono; numerar em vez de usar data quando a tela pergunta "o que veio depois" (D1); `for_no_key_update` para travar uma linha que outras tabelas referenciam (D4); limite de envio contado no banco (D6), hoje pendência do `escala.md` em outras operações; `voltar` com lista fixa (D8); e `app-contador` nas peças da skill `visual`.

Ressalvas aceitas:
-
