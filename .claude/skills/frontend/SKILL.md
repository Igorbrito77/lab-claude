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
6. Dado pessoal de terceiro (nome, e-mail, telefone) NUNCA vai para o endereço da página, nem como filtro
   ou busca: ele fica no histórico e vai junto quando alguém copia o link.

## Armadilhas
1. O front chama `/graphql` na própria origem, e o `proxy.conf.json` repassa para a API. Não use
   `http://localhost:3100` no código.
2. O Apollo entrega a resposta de forma assíncrona nos testes. `fixture.whenStable()` não basta:
   espere a tela mudar com `vi.waitFor` (veja `detalhe-anuncio.spec.ts`).
3. Se abrir a tela muda o dado que um filtro usa (como marcar como lido), busque a lista uma vez e filtre
   no navegador: perguntada de novo, a API já não sabe o que era novo (`web/src/app/candidatos/`).
4. Link para a rota já aberta, mudando só os parâmetros, reaproveita o componente e não busca de novo. Se o
   clique promete dado atual, peça a recarga, menos com Ctrl, Meta, Shift ou Alt, que abrem o link em outro
   lugar (`web/src/app/notificacoes/botao/botao-notificacoes.ts`).
5. Dado digitado por visitante que entra em `mailto:` ou em URL externa precisa de `encodeURIComponent`: um
   `?` no e-mail acrescentaria destinatários. Links de contato já prontos em `web/src/app/comum/contato.ts`.
6. `SessaoService.proprietario()` tem três estados: logado, `null` para visitante e `undefined` enquanto a API
   não respondeu. Sem resposta, `exigirLogin` abre a tela, que mostra a própria falha. Compare com `null`
   antes de tratar alguém como visitante.
7. Nos testes, `fixture.whenStable()` não termina enquanto um `rxResource` espera resposta. Responda todas
   as consultas antes de chamá-lo.
8. Teste que usa o voltar do navegador precisa de `TestBed.inject(Router).setUpLocationChangeListener()`
   (`web/src/app/app.routes.spec.ts`).
