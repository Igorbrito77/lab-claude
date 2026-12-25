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
