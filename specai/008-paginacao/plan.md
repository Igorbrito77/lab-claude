# Plano 008: Paginação das listas

Status: aprovado
Spec: `specai/008-paginacao/spec.md`

## Antes de começar
- Branch `feature/008-paginacao`, a partir da `main`. A correção do `escala.md` sobre o `take` (D1) ainda está sem commit e vai junto.
- A API de desenvolvimento recarrega sozinha e faz a carga inicial no banco de quem desenvolve. A fase 0 é testada em uma cópia, e o código só entra no projeto pronto.
- Nenhuma migration, variável no `.env` ou dependência nova.
- Muitos testes de hoje esperam que as três consultas devolvam a lista direto. Eles passam a ler `itens`, porque o formato mudou na spec, e continuam provando o mesmo. Os de filtro de candidatos saem do navegador e viram testes da API, junto com a regra (fase 3).

## Impacto

### Banco
Nada muda. Com 10 mil imóveis, a primeira página leva 2 ms e a última 12 ms sem índice novo. Com 10 mil pedidos de um dono, 15 e 22 ms.

### API
```graphql
# Sem login
anuncios(filtros: FiltrosImovelInput, pagina: Int! = 1): PaginaDeAnuncios!

# Só o proprietário logado
meusImoveis(situacao: SituacaoImovel! = ATIVO, filtros: FiltrosImovelInput, pagina: Int! = 1): PaginaDeImoveis!
candidatos(filtros: FiltrosCandidatosInput, pagina: Int! = 1, visita: DateTime, pedido: ID): PaginaDeCandidatos!
imoveisComCandidatos: [ImovelComCandidatos!]!     # nova: as opções do filtro por imóvel

type PaginaDeAnuncios {       # PaginaDeImoveis é igual, com Imovel
  itens: [Anuncio!]!
  total: Int!                 # de todas as páginas
  pagina: Int!                # a devolvida, que pode não ser a pedida (D2)
  paginas: Int!               # no mínimo 1
}
type PaginaDeCandidatos { itens: [Candidato!]!  total: Int!  pagina: Int!  paginas: Int!  visita: DateTime! }

input FiltrosCandidatosInput { imovelId: ID  soNovos: Boolean  busca: String }   # todos opcionais
type Candidato { ...  novo: Boolean! }            # no lugar de `lido` (D5)
type ImovelComCandidatos { id  tipo  logradouro  numero  complemento  bairro  cidade  uf  ativo }
```
`marcarNotificacoesComoLidas` passa a recusar mais de 10 ids. Página menor que 1 e lista grande demais usam o `DADOS_INVALIDOS` que já existe. Tentar escolher o tamanho é recusado pelo próprio GraphQL, porque não há esse argumento. Nenhum código de erro novo.

### Front
| Onde | Mudança |
|---|---|
| `/imoveis` e `/meus-imoveis` | Controles de página abaixo dos cartões, e `pagina` no endereço |
| `/candidatos` | Controles de página. Filtro, busca e "Só novos" passam a consultar a API |
| Sino | O link leva também o id do pedido, em `pedido` |

Nenhuma rota nova.

### Volume e limites
| O que cresce | Limite |
|---|---|
| Imóveis | 16 por página, fixo na API |
| Pedidos | 10 por página, fixo na API |
| Ids em `marcarNotificacoesComoLidas` | 10 |
| Texto da busca | 254 caracteres, o tamanho do e-mail |
| `imoveisComCandidatos` | **Sem limite: exceção à invariante 10 da skill `backend`** (D7) |

### Invariantes tocadas
- **`aluguel` 5 (não apagar):** nada é apagado. A marcação como visto continua igual, só com menos ids por vez.
- **`aluguel` 6 (dinheiro):** o valor segue como texto. As outras invariantes dependem de contrato e não são tocadas.
- **`backend` 7, 8 e 9:** a busca vai como parâmetro e com os curingas escapados (D6), e toda consulta de candidato leva o `donoId`, inclusive a que localiza o `pedido` (D8).
- **`backend` 10:** as três listas passam a cumpri-la. A exceção é a D7.
- **`frontend` 6 (dado pessoal):** o texto da busca continua fora do endereço. O id do pedido não é dado pessoal e sai do endereço logo depois de usado (D8).

## Decisões técnicas

### As três listas
- **D1 - As fotos deixam de ser ordenadas na consulta.** Hoje a listagem ordena também por `fotos.ordem`. Com limite, o TypeORM passa a contar fotos: no teste, pedir 16 imóveis devolveu 6. A consulta ordena só por data e id, e as fotos, no máximo 10 por imóvel, são ordenadas em memória.
- **D2 - A API conta primeiro e ajusta a página pedida.** Se ela passar da última, devolve a última e diz qual foi (RN07 e RN08). A tela corrige o endereço. Isso também impede que um número enorme faça o banco percorrer a tabela à toa.
- **D3 - Páginas por deslocamento, e não por cursor.** O `escala.md` prefere cursor em lista longa, mas ele não permite ir direto à página 7 nem saber quantas há (RN02). A última página de 10 mil imóveis levou 12 ms.
- **D4 - Mudar de página cria uma entrada no histórico; mudar filtro continua substituindo.** É o que faz o voltar do navegador ir à página anterior (RN06) sem desfazer filtro por filtro.

### Candidatos
- **D5 - Uma "visita" mantém o que é novo.** A primeira resposta traz a hora do banco, e a tela a devolve nas consultas seguintes. "Novo" passa a ser o pedido não visto **ou visto depois que a visita começou**, e pedido criado depois dela fica de fora. Por isso, marcar os 10 da página 1 não tira ninguém de "Só novos" nem desloca a página 2 (RN13 e RN14). A hora é a do banco porque o relógio do computador da pessoa pode estar errado.
- **D6 - A busca ignora acentos no próprio Postgres, sem extensão nem coluna nova.** `normalize` separa o acento da letra, e uma expressão o remove: é o que a função `normalizar` da API já faz. As duas deram o mesmo resultado em 10 textos difíceis, como "Ångström" e "Nguyễn", mas não em todos: `normalizar` remove acentos de mais alfabetos. Por isso a expressão do banco vale para os dois lados, a coluna e o texto procurado. Custa 111 ms para um dono com 10 mil pedidos, então a tela espera meio segundo depois da última tecla, como nos preços da 005.
- **D7 - As opções do filtro por imóvel vêm em uma consulta própria, sem limite.** Hoje saem da lista inteira, que deixa de existir. Cortar as opções esconderia imóveis, e a RN10 pede todos. É uma linha curta por imóvel do dono, sem fotos: mil imóveis, 2,4 ms. A `description` avisa do motivo.
- **D8 - O sino leva o id do pedido no endereço, e a tela o retira depois de usar.** A API calcula em que página ele está. Assim funciona também ao abrir o link em outra aba, e recarregar volta à página 1 (RN16). Pedido de outro dono recebe a mesma resposta de um que não existe: a página 1. O aviso interno que o sino manda à tela aberta deixa de ser necessário e sai.
- **D9 - O imóvel escolhido vem sempre de `meuImovel`.** Hoje essa consulta só acontece quando ele não tem pedidos. Fazê-la sempre simplifica a tela e mantém a diferença entre "nenhum pedido" e "não encontrado" (RN18 e RN19 da 007).

### Tela
- **D10 - Uma peça só para os controles, `app-paginacao`.** Ela recebe a página e o total de páginas e avisa a escolhida. Quem guarda a página é cada tela: as listagens no endereço, "Candidatos" em memória (RN16).
- **D11 - O começo da lista é o texto da quantidade.** Ele já recebe o foco ao limpar filtros e já é anunciado pelo leitor de tela. Ganha a página e uma folga no topo, para o cabeçalho fixo não o cobrir.
- **D12 - Ao inativar, o cartão sai na hora e a página é pedida de novo**, para o próximo ocupar a vaga (RN08).

### Dados de exemplo
- **D13 - A carga passa a ser conferida por proprietário.** Hoje uma conferência só, a de que o Pancho tem senha, vale para tudo, e quem já tem o Pancho nunca receberia os outros. A mesma regra passa a valer para cada um: quem já tem senha não é tocado (RN24). Cada um tem a própria transação.
- **D14 - Os três usam a `SENHA_PANCHO`.** Uma variável nova e obrigatória impediria a aplicação de subir em quem já a instalou. O nome fica, e o `.env.example` explica.
- **D15 - Os imóveis novos nascem com data de 60 e 45 dias antes do imóvel mais antigo que já existir, ou de hoje, se não houver nenhum.** Assim entram depois dos que já existem, e os pedidos podem ter datas variadas sem serem anteriores ao imóvel.
- **D16 - As fotos se repetem.** São as 12 que já estão no repositório, com capas alternadas. Cada imóvel guarda a sua cópia, uns 6 MB no total.

## Fases
Cada fase entrega API e tela juntas, porque o formato da resposta muda. Assim a aplicação funciona ao fim de todas.

### Fase 0: Dados de exemplo
> Atende: RN22, RN23, RN24, RN25. Pedida junto da aprovação do plano; vem antes para dar o que testar nas outras.

- [x] `api/src/exemplos/`: um arquivo por proprietário, com imóveis e candidatos, e a carga por proprietário (D13 a D15)
- [x] Testes: CA19 e CA20 em `exemplos` e2e, e os dados passando pela mesma validação de quem usa a tela
- [x] `.env.example` e `README.md`
- [x] `./scripts/check.sh` verde

### Fase 1: Imóveis para alugar
> Atende: RN01, RN02, RN03, RN04, RN05, RN06, RN07, RN17, RN18, RN20, RN21

- [x] `api/src/comum/pagina.ts` (novo): argumento `pagina`, tipo de página e o cálculo da D2, com teste próprio
- [x] `api/src/foto/`: ordenar as fotos em memória (D1)
- [x] `api/src/anuncio/`: `anuncios` paginada
- [x] `web/src/app/comum/paginacao/` (novo): `app-paginacao` (D10), com teste dos números mostrados
- [x] `web/src/app/comum/filtros/`: `pagina` no endereço (D4), volta à página 1 ao filtrar, e quantidade com a página (D11)
- [x] `web/src/app/anuncios/`: consulta, service e listagem
- [x] Testes na API: CA01, CA02, CA17 e a parte de `anuncios` em CA16, com 3 fotos por imóvel para provar a D1. `anuncio` e `filtros` e2e leem `itens`
- [x] Testes na tela: CA03, CA04, CA05, CA06 e CA15
- [x] `./scripts/check.sh` verde

### Fase 2: Meus imóveis
> Atende: RN01 a RN08, RN17, RN18, RN20

- [x] `api/src/imovel/`: `meusImoveis` paginada
- [x] `web/src/app/imoveis/`: consulta, service e lista, com a D12 e a volta à página 1 ao alternar a situação
- [x] Testes na API: a parte de `meusImoveis` em CA01, CA16 e CA17. `imovel`, `exemplos`, `proprietario`, `sessao` e `filtros` e2e leem `itens`
- [x] Testes na tela: CA07, e a parte de "Meus imóveis" em CA04, CA05 e CA15
- [x] `./scripts/check.sh` verde

### Fase 3: Candidatos
> Atende: RN09, RN10, RN11, RN12, RN13, RN14, RN16, RN17, RN18, RN19, RN20

- [x] `api/src/comum/texto.ts`: escapar curingas, com teste para `\`, `%` e `_`, e a expressão sem acentos da D6, com teste de que concorda com `normalizar`
- [x] `api/src/interesse/`: `candidatos` com filtros, página e visita (D5), `novo` no lugar de `lido`, e `imoveisComCandidatos` (D7)
- [x] `api/src/notificacao/dto/`: limite de 10 ids
- [x] `web/src/app/candidatos/`: a tela consulta a API a cada filtro ou página, guarda a visita e usa a D9. Saem `filtrarCandidatos` e `listarImoveis`; `descreverOpcao` fica
- [x] Testes na API: CA08 a CA12, a parte de `candidatos` em CA16 e CA17, e os casos de `filtrar-candidatos.spec.ts`. `interesse`, `anuncio` e `notificacao` e2e leem `itens`
- [x] Testes na tela: CA08, CA10, CA11, CA14 e CA15, e os da 007 que continuam valendo
- [x] `./scripts/check.sh` verde

### Fase 4: Do sino ao pedido
> Atende: RN15

- [x] `api/src/interesse/`: `pedido` em `candidatos` (D8)
- [x] `web/src/app/notificacoes/`: `pedido` no link, e sai `pedirCandidatosDeNovo`
- [x] `web/src/app/candidatos/`: `pedido` no endereço recomeça a visita, sem busca nem "Só novos", e depois é retirado
- [x] Testes: CA13 na API e na tela; pedido de outro dono, inexistente e malformado abrem na página 1; CA09 da 003 e CA10 da 007 continuam valendo
- [x] `./scripts/check.sh` verde

### Fase 5: Conferência final
> Atende: o fluxo completo

- [x] No navegador, em ambiente separado do seu: CA01, CA05, CA07, CA10, CA11, CA12 e CA13
- [x] CA18 com capturas em 1280, 768, 375 e 320 px, nas três telas
- [x] Só com o teclado: mudar de página, filtrar e chegar aos cartões, sem o cabeçalho cobrir o foco
- [x] Avisos no topo das specs 002, 003, 005 e 007, e a feature na lista do `README.md`
- [x] `./scripts/check.sh` verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01 | fases 1 e 2 | no navegador na fase 5 |
| CA02 | fase 1 | fase 1 |
| CA03, CA06 | | fase 1 |
| CA04, CA05, CA15 | | fases 1 a 3; CA05 também na fase 5 |
| CA07 | fase 2 | fase 2, e no navegador na fase 5 |
| CA08, CA10, CA11 | fase 3 | fase 3; CA10 e CA11 também na fase 5 |
| CA09, CA12 | fase 3 | CA12 no navegador na fase 5 |
| CA13 | fase 4 | fase 4, e no navegador na fase 5 |
| CA14 | | fase 3 |
| CA16, CA17 | fases 1 a 3 | |
| CA18 | | fase 5, no navegador, porque depende de layout |
| CA19, CA20 | fase 0; as páginas, nas fases 1 a 3 | |

## Verificação e colheita
- [x] `revisor-aceite`
- [x] `revisor-invariantes`
- [x] `colhedor`

Candidatos à colheita: a armadilha 3 da skill `frontend`, que manda filtrar no navegador e passa a ter a visita como saída (D5); o exemplo da armadilha 4, que cita código que sai na fase 4; `app-paginacao` nas peças da skill `visual`; as pendências do `escala.md` que esta feature resolve; e, na receita "Limite" dele, que com `take` a coluna da ordem precisa estar no `select`, senão a consulta falha.

Ressalvas aceitas:
- O limite vale por campo do GraphQL (RN18 e RN19): repetido com apelidos em uma só requisição, ele devolve ou marca mais de uma página. A tela não faz isso, e só alcança o que a pessoa já pode ver.
- Mudar um filtro na página 3 e usar o voltar do navegador leva à página 2 sem o filtro, consequência da D4.
- Não foi conferido com leitor de tela real nem fora do Chromium.
