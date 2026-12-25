# Plano 007: Candidatos em um lugar só

Status: aprovado
Spec: `specai/007-central-candidatos/spec.md`

## Antes de começar
- Branch `feature/007-central-candidatos`, a partir do commit `a950fcd`, que traz a 006. Ela ainda não está na `main`, e esta feature usa o cabeçalho e o retrato criados lá.
- Nenhuma migration, variável no `.env` ou dependência nova.
- Alguns testes de hoje conferem o endereço antigo e o link "Voltar para meus imóveis". Eles mudam porque a regra mudou na spec ("O que muda nas specs anteriores"), e não para o check passar.

## Impacto

### Banco
Nada muda. A consulta usa os índices que já existem, `IX_imovel_proprietario` e `IX_interesse_imovel`.

### API
```graphql
# Só o proprietário logado
candidatos: [Candidato!]!                          # perde o imovelId e passa a trazer os de todos os imóveis dele
candidatosPorImovel: [QuantidadeDeCandidatos!]!    # nova, só com os imóveis que têm ao menos um

type Candidato { ...  imovel: Imovel! }            # campo novo
type QuantidadeDeCandidatos { imovelId: ID!  total: Int!  novos: Int! }
```
Nenhum código de erro novo. `meuImovel`, `marcarNotificacoesComoLidas` e `notificacoes` continuam iguais.

### Front
| Onde | Mudança |
|---|---|
| `/candidatos` (rota nova) | A tela, com o imóvel escolhido em `?imovel=<id>` |
| `/meus-imoveis/:id/candidatos` | Vira redirecionamento para a rota nova |
| Cabeçalho | "Candidatos" no menu, e ajuste de larguras |
| `/meus-imoveis` | Quantidade no botão "Candidatos" de cada cartão |
| `/imoveis/:id` e sino | Levam à tela nova |

### Invariantes tocadas (skill `aluguel`)
- **5 (não apagar):** a tela só consulta e marca como lido. Nenhuma operação apaga pedido.
- **6 (dinheiro):** o valor do aluguel segue como texto até a formatação, com `formatarReais`.
- **1 a 4:** dependem de contrato e cobrança, e não são tocadas.

## Decisões técnicas
- **D1 - A tela busca todos os pedidos uma vez e filtra no navegador.** O filtro de imóveis e a busca respondem na hora, e "Só novos" só funciona assim: abrir a tela já marca os pedidos como lidos, então a API responderia que não há mais nenhum novo. O limite é o volume: sem paginação, que está fora do escopo, funciona bem com centenas de pedidos, não com dezenas de milhares.
- **D2 - `candidatos` perde o `imovelId`.** Com a D1, ninguém mais o usaria. Ele só sai na fase 3, junto com a tela antiga, para ela continuar funcionando até lá.
- **D3 - Só o imóvel sem pedidos exige outra consulta.** Quando o do endereço não está entre os que têm pedidos, a tela pergunta `meuImovel`. A resposta separa "nenhum pedido neste imóvel" (RN18) de "imóvel não encontrado" (RN19), que já é igual para o inexistente, o de outro dono e o id malformado.
- **D4 - A quantidade vem em uma consulta própria, e não em um campo de `Imovel`.** O campo faria uma consulta por cartão. Separada, ela também não derruba "Meus imóveis" se falhar: o botão fica só com "Candidatos".
- **D5 - É marcado como lido só o que a lista mostra**, uma vez por visita. Com um imóvel escolhido, os outros continuam não lidos até aparecerem (CA07). Usa a mesma marcação de hoje.
- **D6 - O clique no sino sempre pede a lista de novo.** Hoje isso só acontece se o endereço for idêntico. Com uma tela só, quem está em "Todos" e clica em uma notificação muda apenas o filtro, e o pedido recém-chegado não apareceria. Fora da tela, o pedido não tem efeito.
- **D7 - Trocar o imóvel substitui a entrada do histórico**, como nos filtros da 005. Assim o voltar do navegador sai da tela de uma vez e chega a "Meus imóveis" com os filtros de lá (RN16).
- **D8 - Celular é DDD seguido de 9 e mais 8 dígitos.** O link é `https://wa.me/55<número>?text=<texto>`, aberto em outra aba sem informar de onde veio.
- **D9 - "WhatsApp" não é laranja.** Ele aparece em cada pedido, e a skill `visual` permite um botão principal por tela. Fica como botão comum, com ícone.
- **D10 - O painel de filtros das listagens vira peça comum.** Hoje, a parte que fica sobre a foto está presa ao componente de filtros de imóveis. No celular, os três campos ficam sempre à vista, sem o botão "Filtros", que existe para esconder seis.
- **D11 - "Limpar filtros" limpa tudo, inclusive o imóvel**, como na RN13 da 005.
- **D12 - O cabeçalho precisa de dois ajustes para caber o terceiro item.** Pela conta de larguras, abaixo de 480 px o menu usa texto de `0.875rem` e espaço menor. Entre 768 e 960 px, o proprietário fica só com a inicial, como já é no celular, e o espaço entre os itens também diminui. As medidas são conferidas no navegador na fase 4.

## Fases

### Fase 1: Consultas na API
> Atende: RN01, RN02, RN03, RN05, RN17

- [x] `api/src/interesse/interesse.entity.ts`: `imovel` passa a ser exposto em `Candidato`
- [x] `api/src/interesse/interesse.service.ts` e `.resolver.ts`: `candidatos` com `imovelId` opcional por enquanto (D2). Sem ele, traz os de todos os imóveis do dono, ativos e inativos, com imóvel e fotos na mesma consulta
- [x] `api/src/interesse/quantidade-de-candidatos.model.ts` e `candidatosPorImovel`: uma consulta agrupada por imóvel (D4)
- [x] Testes em `api/test/interesse.e2e-spec.ts` (novo): a parte de API de CA01, CA02 e CA12; ordem entre imóveis diferentes; nenhum dado de outro dono nas duas consultas
- [x] `api/test/sessao.e2e-spec.ts`: a consulta nova entra na lista das que exigem login
- [x] `./scripts/check.sh api` verde

### Fase 2: Tela "Candidatos"
> Atende: RN01, RN02, RN03, RN04, RN06, RN07, RN08, RN09, RN10, RN11, RN12, RN13, RN14, RN18, RN19, RN20, RN21

- [x] `web/src/app/candidatos/`: consulta, service e tela, na rota `/candidatos` com `exigirLogin`
- [x] `filtrar-candidatos.ts`: imóvel, "Só novos" e busca, em função pura com teste próprio; opções do filtro em ordem alfabética, com endereço e "(inativo)"
- [x] `cartao/`: o pedido, com retrato, marca "Novo", mensagem, contatos e o imóvel ao lado ou abaixo
- [x] Imóvel escolhido: dados dele uma vez, acima da lista
- [x] `web/src/app/comum/contato.ts`: celular ou fixo, e o link do WhatsApp com o texto da P3 (D8), com teste
- [x] `web/src/styles.scss` e `comum/filtros/`: painel de filtros comum (D10), sem mudar a aparência das listagens
- [x] Marcação como lido (D5) e atualização pedida pelo sino
- [x] Testes: a parte de tela de CA01, CA02, CA04, CA06 e CA07; e CA03, CA05, CA08, CA13, CA14 e CA15
- [x] `./scripts/check.sh web` verde

### Fase 3: Caminhos até a tela
> Atende: RN01, RN15, RN16, RN17

- [x] `app.html` e `app.scss`: "Candidatos" no menu e as larguras (D12)
- [x] `lista-imoveis`: quantidade no botão, sem repassar os filtros da lista para a tela nova
- [x] `detalhe-anuncio.html` e `botao-notificacoes.ts`: destino novo, e o sino sempre pede a lista (D6)
- [x] `app.routes.ts`: redirecionamento do endereço antigo
- [x] Sai `web/src/app/imoveis/candidatos/`, com os testes dela já cobertos na tela nova, e o `imovelId` de `candidatos` na API (D2)
- [x] Testes: CA09, CA10, CA11 e a parte de tela de CA12; `anuncio.e2e-spec.ts` e `notificacao.e2e-spec.ts` passam a usar a consulta sem `imovelId`, mantendo o que cada um prova
- [x] `./scripts/check.sh` completo verde

### Fase 4: Conferência final
> Atende: o fluxo completo

- [x] No navegador, em ambiente separado do seu: CA02, CA05, CA06, CA09, CA10 e CA11, com pedidos enviados pela tela pública
- [x] CA16 com capturas em 1280, 768, 375 e 320 px, com mensagem e nome longos; cabeçalho também em 480, 900 e 960 px
- [x] "Meus imóveis" e a listagem pública iguais a antes, por causa do painel comum (D10)
- [x] Só com o teclado: filtrar, buscar e chegar aos contatos
- [x] Link do WhatsApp conferido pelo endereço, sem abrir a conversa
- [x] Avisos no topo das specs 002, 003 e 005, e a feature na lista do `README.md`
- [x] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01 | fase 1 | fase 2 |
| CA02 | fase 1 | fase 2, e no navegador na fase 4 |
| CA03, CA08, CA13, CA14, CA15 | | fase 2 |
| CA04, CA07 | | fase 2 |
| CA05, CA06 | | fase 2, e no navegador na fase 4 |
| CA09, CA10, CA11 | | fase 3, e no navegador na fase 4 |
| CA12 | fase 1 | fase 3 |
| CA16 | | fase 4, no navegador, porque depende de layout |

## Verificação e colheita
- [x] `revisor-aceite`
- [x] `revisor-invariantes`
- [x] `colhedor`

Candidatos à colheita: filtro no navegador quando abrir a tela muda o dado filtrado (D1), e o painel de filtros comum na skill `visual` (D10).

Ressalvas aceitas:
-
