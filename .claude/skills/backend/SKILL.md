---
name: backend
description: >-
  Convenções da API em `api/` (NestJS 12, GraphQL code first, TypeORM 1, Postgres, Vitest). Use ao
  criar ou alterar resolver, service, entity, migration, input ou teste em `api/`. NÃO use para
  regra de negócio de aluguel (→ aluguel) nem para tela (→ frontend).
---

# Backend

Exemplo vivo de módulo: `api/src/saude/`. As versões são recentes; na dúvida, consulte
https://docs.nestjs.com/llms.txt em vez de responder de memória.

## Organização
- Uma pasta por domínio em `api/src/<dominio>/`: `*.module.ts`, `*.resolver.ts`, `*.service.ts`,
  `*.entity.ts`, `dto/*.input.ts` e o teste `*.spec.ts` ao lado do arquivo.
- Resolver só recebe e devolve. Regra de negócio fica no service.
- Entrada de mutation é um `@InputType` validado com `class-validator`.

## Invariantes
1. O projeto é ESM: import relativo SEMPRE termina em `.js`, mesmo apontando para um `.ts`.
2. Mudança de banco é SEMPRE por migration. `synchronize` NUNCA é ligado.
3. Migration já enviada ao repositório NUNCA é editada; crie outra.
4. `api/schema.gql` é gerado. NUNCA edite à mão, mas inclua no commit: ele é o contrato com o front.
5. Teste e2e usa SEMPRE `DATABASE_URL_TEST`, nunca o banco de desenvolvimento.
6. Segredo (senha, token, chave) NUNCA é commitado nem tem valor padrão no `docker-compose.yml`. Ele fica
   no `.env`, entra no compose como `${NOME:?mensagem}` e no `.env.example` com valor fictício.
7. Valor que vem de fora NUNCA é concatenado em SQL: vai pelos operadores do TypeORM ou como parâmetro
   (`:nome`, `$1`). Nome de coluna e direção de ordenação não aceitam parâmetro: escolha de uma lista fixa
   no código. Juntar o `getQuery()` de uma subconsulta pode, desde que os parâmetros dela vão junto
   (`api/src/notificacao/notificacao.service.ts`).
8. Texto do usuário em `LIKE` ou `ILIKE` SEMPRE tem `\`, `%` e `_` escapados com `\`, inclusive no `ILike()`
   do TypeORM, que evita injection mas não escapa curinga. Escape, não apague: apagar faz a busca não achar
   o que a pessoa digitou. Use `contendo`, de `api/src/comum/texto.ts`.
9. Consulta ou gravação de dado privado do proprietário SEMPRE leva o `donoId` do login na própria condição,
   ou na do registro pai conferido antes na mesma transação. Id que vem do cliente só restringe, nunca amplia,
   e o de outro dono recebe a mesma resposta de um que não existe (`api/src/imovel/imovel.service.ts`).
10. Listagem nova SEMPRE tem limite no banco e ordem com desempate por `id`. Lista recebida tem
    `@ArrayMaxSize` e texto recebido tem tamanho máximo (`api/src/comum/campos.ts`).
11. Campo de `@ResolveField` que consulta o banco NUNCA é pedido em uma lista sem carga em lote. Avise na
    `description` do campo, como em `Anuncio.proprietario`.
12. Dentro de uma transação, use só o `manager` dela: um repositório injetado pede outra conexão enquanto a
    primeira está presa. Chamada de rede e hash de senha vêm antes. A conferência de dono que depende de trava
    fica dentro (`api/src/interesse/interesse.service.ts`).

## Escala
Leia [escala.md](escala.md) antes de criar ou alterar listagem, filtro, contagem, operação em lote ou índice.

## Criar uma migration
1. Crie ou altere a `*.entity.ts` e registre com `TypeOrmModule.forFeature([...])`.
2. Rode `docker compose run --rm -T api npm run migration:generate -- src/database/migrations/Nome`.
3. Leia o SQL gerado e confira se faz só o esperado.
4. Registre a classe em `api/src/database/migrations/index.ts`, em ordem cronológica.
5. A API aplica as pendentes ao subir.

## Armadilhas
1. Migration não registrada no `index.ts` não roda e não dá erro; o sintoma é tabela inexistente.
2. O Postgres devolve `numeric` como `string`. Não converta dinheiro para `number`.
3. A CLI do TypeORM compila em `dist-cli/`. Não aponte para `dist/`, que é do servidor em execução.
4. Os testes são em Vitest: use `vi.fn()`, não `jest.fn()`.
5. A imagem do Node é `slim`, não `alpine`: o lint com tipos (`tsgolint`) não executa em musl.
6. `count(*)` do Postgres é `bigint` e chega como texto no `getRawMany`. Use `count(*)::int`
   (`api/src/interesse/interesse.service.ts`).
7. O TypeORM 1 lança erro com `undefined` ou `null` em uma condição `where`. Monte a condição só com o que
   existe (`api/src/imovel/filtro.service.ts`); para buscar nulo, use `IsNull()`.
8. Busca que ignora acentos usa `normalizadoNoBanco` (`api/src/comum/texto.ts`) dos dois lados, na coluna e no
   parâmetro: `\p{M}` e `\s` do JavaScript não têm o mesmo alcance no Postgres, e normalizar um lado na API
   esconderia nomes. Ao mudar, teste escrita não latina e espaço U+00A0 (`api/test/texto.e2e-spec.ts`).
9. `now()` e `@CreateDateColumn` dão a hora do início da transação: ao perguntar "o que veio depois" por data,
   perde-se o registro de uma que começou antes e terminou depois. Numere dentro do registro pai, com a linha
   dele travada (`gravar`, em `api/src/conversa/conversa.service.ts`).
10. Para pôr gravações em fila travando uma linha que outras tabelas referenciam (conta, conversa), use
    `for_no_key_update`: `pessimistic_write` também barra quem grava uma referência a ela e causou deadlock.
    Trave sempre na mesma ordem (`reservarEnvio`, em `api/src/conversa/conversa.service.ts`).
11. O `MaxLength` do class-validator não conta o caractere invisível de alguns emojis (U+FE0F), que o
    `varchar(n)` conta: passa na validação e falha ao gravar. Texto que vai para o banco usa `TextoObrigatorio`
    ou `TextoOpcional` (`api/src/comum/campos.ts`).
