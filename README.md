# Lab de aluguel de imóveis

Projeto de estudo: um sistema pequeno de aluguel de imóveis, feito do zero, para praticar
desenvolvimento com IA usando o Claude Code.

**Stack:** NestJS 12, GraphQL e TypeORM na API, Postgres 17, Angular 22 no front. Tudo em Docker.

## Rodar
```bash
cp .env.example .env    # só na primeira vez
docker compose up -d
```

| Serviço | Endereço |
|---|---|
| Front | http://localhost:4300 |
| API (GraphiQL) | http://localhost:3100/graphql |
| Postgres | `localhost:5433`, usuário, senha e banco `aluguel` |

Na primeira vez, a instalação das dependências leva cerca de um minuto. Senhas, chaves e portas ficam no
`.env`, que não vai para o git. Variável nova entra também no `.env.example`, com valor fictício.

Para ver o banco no pgAdmin, rode `docker compose up -d pgadmin` e abra http://localhost:5054. O servidor
"Lab aluguel" já vem cadastrado, sem login. Para parar, rode `docker compose stop pgadmin`: o `stop` e o
`down` sem nome de serviço não incluem o pgAdmin.

## Verificar
```bash
./scripts/check.sh
```
Roda formatação, lint, tipos, build, testes unitários e e2e. Aceita `api` ou `web` para rodar só um lado.

## Como a IA está organizada
| Onde | Para quê |
|---|---|
| `CLAUDE.md` | O que o Claude lê em toda sessão: comandos, fluxo e regras |
| `.claude/skills/` | Conhecimento por área, carregado quando o assunto aparece |
| `.claude/agents/` | Revisores e colhedor, cada um com um papel |
| `.claude/hooks/` | Trava automática: o Claude não faz push |
| `specai/` | Spec e plano de cada feature |

O fluxo é spec, plano, execução, verificação e colheita.

## Ordem sugerida das features
1. Cadastro de imóveis
2. Cadastro de inquilinos
3. Contrato de aluguel, com bloqueio de períodos sobrepostos
4. Geração das cobranças mensais
5. Pagamento e atraso
