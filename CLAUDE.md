# Lab de aluguel de imóveis

Projeto de estudo para praticar desenvolvimento com IA. Responda em português do Brasil, direto ao ponto.

## Estrutura
- `api/`: NestJS 12, GraphQL code first, TypeORM 1, Postgres. Antes de mexer, use a skill `backend`.
- `web/`: Angular 22 com Standalone Components e Apollo. Antes de mexer, use a skill `frontend` e, se
  a mudança aparece na tela, também a `visual`.
- `specai/`: uma pasta por feature, no formato `NNN-nome-curto/`, com `spec.md` e `plan.md`.
- Regras de negócio: skill `aluguel`.

## Comandos
Node e Postgres rodam só em container. Não rode `npm` direto na máquina.

| Para | Comando |
|---|---|
| Subir tudo | `docker compose up -d` (front em :4300, API em :3100/graphql, banco em :5433) |
| Verificar tudo | `./scripts/check.sh` (ou só `api` / `web`) |
| Rodar um script npm | `docker compose run --rm -T --no-deps api npm run <script>` (ou `web`) |
| Gerar migration | `docker compose run --rm -T api npm run migration:generate -- src/database/migrations/Nome` |

## Fluxo de uma feature
1. **Spec:** escreva `spec.md` a partir de `specai/_templates/spec.md`. O que estiver ambíguo vira pergunta, não suposição.
2. **Plano:** com a spec aprovada, escreva `plan.md` a partir do template. Cada fase diz quais regras (RN) atende.
3. **Execução:** com o plano aprovado, implemente uma fase por vez.
4. **Verificação:** rode `./scripts/check.sh` ao fim de cada fase. No fim da feature, ofereça os agentes `revisor-aceite` e `revisor-invariantes`.
5. **Colheita:** ofereça o agente `colhedor` para guardar nas skills o que foi aprendido.

Correção pequena, ajuste de texto ou de estilo não precisa de spec: faça e verifique.

## Regras
- Uma tarefa só está pronta com `./scripts/check.sh` verde. Se algo falhar, mostre a saída; nunca pule ou apague teste para passar.
- Regra de negócio nova ou alterada vem com teste.
- As invariantes da skill `aluguel` só mudam com autorização explícita. Se o pedido conflitar com uma delas, pare e avise.
- Mudança de banco é sempre por migration. `synchronize` fica desligado.
- O README tem duas versões, `README.md` em inglês e `README.pt-BR.md` em português. Mudou uma, atualize a outra.
- Commit só quando for pedido. O push é sempre manual, e um hook bloqueia.
