---
name: frontend
description: >-
  Convenções do front em `web/` (Angular 22, Standalone Components, signals, Apollo, Vitest). Use ao
  criar ou alterar tela, componente, rota, consulta GraphQL ou teste em `web/`. NÃO use para regra de
  negócio de aluguel (→ aluguel) nem para a API (→ backend).
---

# Frontend

Exemplo vivo de tela: `web/src/app/anuncios/detalhe/`.

## Organização
- Uma pasta por domínio em `web/src/app/<dominio>/`, com rota carregada por `loadComponent`.
- Nome sem sufixo: `entrar.ts` com a classe `Entrar`, e não `entrar.component.ts`.
- Consulta GraphQL em arquivo próprio, `*.query.ts` ou `*.mutation.ts`, com o tipo da resposta.
- Aparência, textos de interface e peças prontas: skill `visual`.

## Invariantes
1. Só Standalone Components. NUNCA crie `NgModule`.
2. Estado da tela em `signal`/`computed`. No template use `@if`, `@for` e `@switch`.
3. Toda tela que busca dados trata carregando, vazio, erro e sucesso.
4. O tipo da resposta segue o `api/schema.gql`. Confira o schema antes de escrever a consulta.
5. A regra de negócio é garantida na API. A tela pode antecipar o aviso, nunca ser a única barreira.

## Armadilhas
1. O front chama `/graphql` na própria origem, e o `proxy.conf.json` repassa para a API. Não use
   `http://localhost:3100` no código.
2. O Apollo entrega a resposta de forma assíncrona nos testes. `fixture.whenStable()` não basta:
   espere a tela mudar com `vi.waitFor` (veja `detalhe-anuncio.spec.ts`).
