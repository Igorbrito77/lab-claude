# Plano 001: Cadastro de imóveis

Status: aprovado
Spec: `specai/001-cadastro-imoveis/spec.md`

## Impacto

### Banco
Tabela nova `imovel`, criada por uma migration.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | chave primária |
| `tipo` | enum | `CASA`, `APARTAMENTO`, `SALA_COMERCIAL`, `TERRENO` |
| `cep` | varchar(8) | só dígitos |
| `logradouro` | varchar(150) | |
| `numero` | varchar(10) | |
| `complemento` | varchar(60) | aceita nulo |
| `bairro`, `cidade` | varchar(80) | |
| `uf` | varchar(2) | |
| `valor_aluguel` | numeric(12,2) | `CHECK` maior que zero |
| `quartos` | integer | aceita nulo, `CHECK` zero ou mais |
| `area_m2` | numeric(10,2) | aceita nulo, `CHECK` maior que zero |
| `descricao` | varchar(1000) | aceita nulo |
| `ativo` | boolean | padrão `true` |
| `endereco_chave` | text | restrição única `UQ_imovel_endereco_chave`; não aparece na API |
| `criado_em` | timestamptz | padrão `now()`; define a ordem da listagem |

### API
```graphql
imoveis(situacao: SituacaoImovel! = ATIVO): [Imovel!]!   # ATIVO ou INATIVO
imovel(id: ID!): Imovel!

cadastrarImovel(dados: DadosImovelInput!): Imovel!
editarImovel(id: ID!, dados: DadosImovelInput!): Imovel!
inativarImovel(id: ID!): Imovel!
reativarImovel(id: ID!): Imovel!
```

Erros de regra trazem um código em `errors[0].extensions.originalError.codigo`:

| Código | Quando | Dado extra |
|---|---|---|
| `DADOS_INVALIDOS` | algum campo não cumpre a tabela da spec | `campos: [{ campo, mensagem }]` |
| `ENDERECO_DUPLICADO` | endereço já cadastrado | `imovelInativo: true` ou `false` |
| `IMOVEL_INATIVO` | tentativa de editar um inativo | |
| `IMOVEL_NAO_ENCONTRADO` | id inexistente | |

### Front
| Rota | Tela |
|---|---|
| `/imoveis` | Listagem, com alternância entre ativos e inativos |
| `/imoveis/novo` | Formulário de cadastro |
| `/imoveis/:id/editar` | Mesmo formulário, preenchido |

O cabeçalho ganha o link "Imóveis". A tela inicial continua como está.

### Invariantes tocadas (skill `aluguel`)
- **5 (não apagar):** a API não tem operação de exclusão. Inativar só muda `ativo`.
- **6 (dinheiro):** `numeric(12,2)` no banco e texto (`"1234.10"`) no TypeORM, no GraphQL e na tela. Em nenhum ponto vira `number`.
- **1 e 2:** dependem do contrato e não são tocadas. O endereço único ajuda a 1, porque evita dois cadastros do mesmo imóvel.

## Decisões técnicas
- **D1 - Duplicado garantido por uma chave normalizada.** Uma função única monta `endereco_chave` com CEP, logradouro, número e complemento, sem acento, em minúsculas e sem espaço sobrando. A restrição única do banco faz a recusa, então vale também para gravações simultâneas. O service não consulta antes de gravar: tenta gravar e traduz o erro `23505` dessa restrição. Limite conhecido: quem gravar direto por SQL precisa montar a chave.
- **D2 - Edição protegida na própria gravação.** O `UPDATE` leva `WHERE id = ... AND ativo = true`. Se nenhuma linha mudar, o service descobre se o imóvel não existe ou está inativo. Assim, uma inativação feita no meio da edição não é desfeita.
- **D3 - Validação registrada no `AppModule`.** Hoje o `ValidationPipe` está no `main.ts`, e os testes e2e não passam por ele. Vira um `APP_PIPE`, para o teste validar igual à aplicação.
- **D4 - Erros com exceções HTTP do Nest** (`BadRequestException`, `ConflictException`). Testado: o código e os campos chegam ao front. Com `GraphQLError`, cada validação recusada aparece como erro no log.
- **D5 - Limite de tamanho dos valores.** A spec não define teto, mas a coluna tem. A validação recusa aluguel com mais de 10 dígitos inteiros e área com mais de 8, em vez de deixar o banco falhar.
- **D6 - Valor digitado no formato brasileiro.** A tela aceita `1234,10` e `1.234,10`. Recusa `1234.10`, para não gravar um valor cem vezes maior por engano.
- **D7 - Confirmação de inativação na própria linha**, com "Confirmar" e "Cancelar". O ambiente de teste do front não suporta `<dialog>`, e a confirmação na linha dá para testar por completo.
- **D8 - Formulário com Signal Forms**, estável no Angular 22 e coerente com a skill `frontend`.

## Fases

### Fase 1: Banco e chave do endereço
> Atende: RN05 e a base da RN06

- [x] `api/src/imovel/tipo-imovel.enum.ts` e `api/src/imovel/uf.ts`: listas fixas
- [x] `api/src/imovel/endereco-chave.ts`: função pura que monta a chave
- [x] `api/src/imovel/imovel.entity.ts`: entidade com as colunas, os `CHECK` e a restrição única, com nomes de coluna explícitos
- [x] `api/src/imovel/imovel.module.ts`, registrado no `AppModule`
- [x] Migration `CriaImovel`: gerar, **ler o SQL** e só então registrar em `migrations/index.ts`, porque a API em execução aplica assim que recarrega
- [x] Testes (`endereco-chave.spec.ts`): maiúsculas, acentos, espaços, hífen do CEP, complemento vazio igual a nulo, complemento e logradouro diferentes geram chaves diferentes
- [x] `./scripts/check.sh api` verde e migration revertida e reaplicada uma vez

### Fase 2: API de cadastro e listagem
> Atende: RN01, RN02, RN03, RN04, RN05, RN06, RN07, RN08

- [x] `api/src/comum/validacao.ts`: `ValidationPipe` que devolve `DADOS_INVALIDOS` com a lista de campos; sai do `main.ts` e vira `APP_PIPE` (D3)
- [x] `api/src/imovel/dto/dados-imovel.input.ts`: regras da tabela da spec, com mensagens em português; remove espaços das pontas e troca opcional vazio por nulo
- [x] `api/src/imovel/imovel.erros.ts`: exceções com os códigos da tabela acima
- [x] `api/src/imovel/imovel.service.ts`: cadastrar e listar, do mais recente para o mais antigo
- [x] `api/src/imovel/imovel.resolver.ts`: `cadastrarImovel`, `imoveis` e `imovel`
- [x] Arquivos de apoio que surgiram na execução: `situacao-imovel.enum.ts`, `api/src/database/erros.ts` (reconhece a violação da restrição única) e `api/test/apoio.ts`
- [x] Testes unitários do input: cada linha da tabela da spec, com valor válido e inválido
- [x] Testes e2e (`api/test/imovel.e2e-spec.ts`), limpando a tabela do banco de teste antes de cada um: CA01, CA02, CA03, CA04, CA05, CA06, CA07 e CA08, este com dois pedidos simultâneos
- [x] `./scripts/check.sh api` verde e `api/schema.gql` atualizado

### Fase 3: API de edição, inativação e reativação
> Atende: RN09, RN10, RN11, RN12, RN13

- [x] `imovel.service.ts`: editar (D2), inativar e reativar. Inativar um inativo ou reativar um ativo não é erro, só devolve o imóvel
- [x] `imovel.resolver.ts`: `editarImovel`, `inativarImovel` e `reativarImovel`
- [x] A edição recebe todos os campos: opcional não enviado é gravado como nulo
- [x] Testes e2e: CA09, CA10, CA11, CA13, CA14, CA15 (o schema só tem as quatro mutations previstas) e id inexistente
- [x] `./scripts/check.sh api` verde

### Fase 4: Tela de listagem
> Atende: RN03, RN07, RN08, RN10, RN11, RN12

- [x] `web/src/app/comum/formato.ts`: `R$ 1.234,56` a partir do texto, CEP com hífen e conversão do valor digitado (D6)
- [x] `web/src/app/comum/erro-api.ts`: lê o código e os campos do erro do Apollo
- [x] `web/src/app/imoveis/`: `imovel.model.ts`, `imoveis.query.ts`, `imoveis.mutation.ts` e `imoveis.service.ts`
- [x] `web/src/app/imoveis/lista/`: carregando, vazio, erro e sucesso; alternância entre ativos e inativos; inativar com confirmação (D7); reativar; "Editar" só nos ativos
- [x] Rota `/imoveis` e link no cabeçalho
- [x] Testes: CA04, CA11, CA12, CA14, CA16, falha ao carregar e falha ao inativar
- [x] `./scripts/check.sh web` verde
- [x] Tela conferida no navegador, no computador e no celular (Chromium em container, com banco temporário)

### Fase 5: Formulário de cadastro e edição
> Atende: RN01, RN02, RN04, RN09, RN10

- [x] `web/src/app/imoveis/formulario/`: um componente para as duas rotas
- [x] Erro ao lado de cada campo, tanto da validação da tela quanto do `DADOS_INVALIDOS` da API
- [x] Endereço duplicado: mensagem no formulário, com orientação de reativar quando o existente está inativo; o que foi digitado não se perde
- [x] Abrir a edição de um imóvel inativo mostra o aviso para reativar, sem o formulário
- [x] Botão de salvar desativado durante o envio; ao salvar, volta para a listagem
- [x] Testes: CA01, CA02, CA06, CA09, CA10, valor `1234.10` recusado e abertura de inativo
- [x] `./scripts/check.sh` completo verde e telas conferidas no navegador

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01, CA02 | fase 2 | fase 5 |
| CA03, CA05, CA07, CA08 | fase 2 | |
| CA04 | fase 2 | fase 4 |
| CA06 | fase 2 | fase 5 |
| CA09, CA10 | fase 3 | fase 5 |
| CA11, CA14 | fase 3 | fase 4 |
| CA12, CA16 | | fase 4 |
| CA13, CA15 | fase 3 | |

O projeto não tem teste automatizado de navegador. A tela é coberta por teste de componente e pela conferência manual das fases 4 e 5.

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: teste de componente não vê layout (dois defeitos só apareceram nas capturas de tela), `afterEach` com `api.verify()` precisa de `TestBed.resetTestingModule()` para uma falha não derrubar os testes seguintes, dado de teste do Apollo sem `__typename` perde em silêncio os campos que vêm de fragmento, `nest start --watch` precisa de `--no-shell` na imagem `slim`, que não tem `ps`; sem isso a API antiga continua respondendo, campo de input sem regra do `class-validator` é descartado em silêncio pelo `whitelist` (aconteceu com `tipo` na fase 2), validação no `AppModule` (D3), formato de erro (D4), espaço especial que o `Intl` põe depois de `R$` e atrapalha comparação em teste, e falta de `<dialog>` no ambiente de teste.

Ressalvas aceitas:
-
