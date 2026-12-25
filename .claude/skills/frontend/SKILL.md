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
- Lista com filtros ou página no endereço usa `FiltrosDaUrl` (`web/src/app/comum/filtros/`): `escrever` volta à
  primeira página, `irPara` cria entrada no histórico e `seguir` corrige o endereço pelo que a API devolveu.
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
3. Se mostrar a lista muda o dado que um filtro usa (como marcar como visto), perguntar de novo já não diz o
   que era novo. Mande nas consultas seguintes a `visita`, a hora do banco que veio na primeira resposta: o que
   foi visto depois dela continua novo, e o que chegou depois fica de fora
   (`web/src/app/candidatos/candidatos.ts`, `api/src/interesse/interesse.service.ts`).
4. Link para a rota já aberta, mudando só os parâmetros, reaproveita o componente, que só busca de novo se o
   que ele usa mudar. Se o clique promete dado atual, leve no link um parâmetro que a tela usa e depois retira
   do endereço, para o próximo clique mudar de novo (`pedido`, em `web/src/app/candidatos/candidatos.ts`).
5. Dado digitado por visitante que entra em `mailto:` ou em URL externa precisa de `encodeURIComponent`: um
   `?` no e-mail acrescentaria destinatários. Links de contato já prontos em `web/src/app/comum/contato.ts`.
6. `SessaoService.proprietario()` tem três estados: logado, `null` para visitante e `undefined` enquanto a API
   não respondeu. Sem resposta, `exigirLogin` abre a tela, que mostra a própria falha. Compare com `null`
   antes de tratar alguém como visitante.
7. Nos testes, `fixture.whenStable()` não termina enquanto um `rxResource` espera resposta. Responda todas
   as consultas antes de chamá-lo.
8. Teste que usa o voltar do navegador precisa de `TestBed.inject(Router).setUpLocationChangeListener()`
   (`web/src/app/app.routes.spec.ts`).
9. O jsdom não tem `scrollIntoView`: teste de tela que usa `levarAte` define
   `Element.prototype.scrollIntoView = vi.fn()` (`web/src/app/anuncios/lista/lista-anuncios.spec.ts`).
10. Tela que se atualiza sozinha usa `aCada` (`web/src/app/comum/a-cada.ts`) com `exhaustMap`, `timeout`,
    `EM_SEGUNDO_PLANO` e `queryDeduplication: false`, e ignora a falha (`web/src/app/conversas/lista/`). Número
    novo no cabeçalho entra no pedido único do `ContagensService` (`web/src/app/contagens/`).
11. Um total não serve de aviso para recarregar uma lista: ele não muda se um item for lido e outro chegar, nem se
    a pessoa gravar por outro aparelho. Busque a própria lista no intervalo
    (`web/src/app/conversas/lista/lista-conversas.ts`).
12. Em tela com texto digitado, consulta secundária leva `EM_SEGUNDO_PLANO`, mesmo pedida pela pessoa: sem ele,
    a sessão vencida leva ao login e apaga o texto (`listarAnteriores`, em
    `web/src/app/conversas/conversas.service.ts`).
13. Voltar a uma tela depois do login usa o parâmetro `voltar`, conferido contra a lista fixa de
    `web/src/app/sessao/voltar.ts`. Endereço novo entra nessa lista; nunca siga o que veio sem conferir.
14. Limite de texto que precisa bater com o da API conta com `[...texto].length`: `.length` conta um emoji como
    dois, como ainda faz o `maxLength` de `comum/regras.ts` (`web/src/app/conversas/escrever/escrever.ts`).
