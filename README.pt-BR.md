# Lab de aluguel de imóveis

[English](README.md) · **Português**

Aplicação web para anunciar e alugar imóveis, construída do zero **com o Claude Code**. É um projeto de estudo com dois
objetivos: ter um sistema que funciona e praticar um jeito organizado de desenvolver com IA, em que cada feature passa
por especificação, plano, execução e verificação.

![Listagem de imóveis no computador e tela de um imóvel no celular](docs/prints/capa.webp)

**Neste README:** [Como foi feito com o Claude Code](#como-foi-feito-com-o-claude-code) ·
[A aplicação](#a-aplicação) · [Tecnologias](#tecnologias) · [Como rodar](#como-rodar) ·
[Próximas features](#próximas-features)

## Como foi feito com o Claude Code

A IA escreve o código, mas não decide sozinha o que construir. O repositório guarda o que ela precisa saber, o caminho
que toda feature segue e os limites do que ela pode fazer.

### O fluxo de uma feature

```mermaid
flowchart LR
    A["Spec<br/>o que fazer"] -->|dev aprova| B["Plano<br/>como fazer"]
    B -->|dev aprova| C["Execução<br/>uma fase por vez"]
    C --> D["Verificação<br/>check.sh e revisores"]
    D -->|próxima fase| C
    D --> E["Colheita<br/>o aprendizado<br/>vai para as skills"]
    E -.->|próxima feature| A
```

1. **Spec:** regras de negócio numeradas (`RN`) e critérios de aceite (`CA`). O que está ambíguo vira pergunta, não
   suposição.
2. **Plano:** impacto no banco, na API e no front, decisões técnicas e fases. Cada fase diz quais regras atende.
3. **Execução:** uma fase por vez, com os testes junto.
4. **Verificação:** `./scripts/check.sh` verde ao fim de cada fase. No fim da feature, o Claude oferece os agentes
   revisores.
5. **Colheita:** o agente `colhedor` guarda nas skills o que vale para as próximas features.

### As peças

| Peça | Onde | Papel |
|---|---|---|
| **Instruções** | [`CLAUDE.md`](CLAUDE.md) | O que o Claude lê em toda sessão: estrutura, comandos, fluxo e regras. É curto de propósito |
| **Skills** | [`.claude/skills/`](.claude/skills) | Conhecimento por assunto, carregado só quando ele aparece |
| **Specs e planos** | [`specai/`](specai) | Uma pasta por feature, a partir de [modelos](specai/_templates) |
| **Agentes** | [`.claude/agents/`](.claude/agents) | Revisão e colheita, cada um com um papel e só as ferramentas de que precisa |
| **Hook** | [`.claude/hooks/`](.claude/hooks) | Bloqueia o `git push` feito pelo Claude. Publicar é sempre decisão do dev |
| **Permissões** | [`.claude/settings.json`](.claude/settings.json) | Libera os comandos do dia a dia e impede a leitura do `.env` |
| **Verificação** | [`scripts/check.sh`](scripts/check.sh) | Um comando para formatação, lint, tipos, build e testes. Sem ele verde, nada está pronto |

**Skills**

| Skill | O que ensina |
|---|---|
| [`aluguel`](.claude/skills/aluguel/SKILL.md) | Regras de negócio. Exemplo: um imóvel nunca tem dois contratos com períodos sobrepostos |
| [`backend`](.claude/skills/backend/SKILL.md) | Convenções da API: organização, migrations, segredos e testes |
| [`frontend`](.claude/skills/frontend/SKILL.md) | Convenções do Angular: componentes, estado e consultas GraphQL |
| [`visual`](.claude/skills/visual/SKILL.md) | Padrão visual: cores, peças prontas, textos de interface e acessibilidade |

Cada skill separa **invariantes**, que nunca podem ser quebradas, de **armadilhas**, que são erros fáceis de cometer.

**Agentes**

| Agente | Pergunta que responde |
|---|---|
| [`revisor-aceite`](.claude/agents/revisor-aceite.md) | A feature faz o que a spec pediu? Confere na aplicação em execução, e não lendo o código |
| [`revisor-invariantes`](.claude/agents/revisor-invariantes.md) | A mudança quebra alguma regra das skills? Só aponta com o número da regra e a linha do código |
| [`colhedor`](.claude/agents/colhedor.md) | O que esta feature ensinou que vale guardar? Só escreve nas skills |

### Da regra ao teste

O número da regra acompanha a feature do começo ao fim. Um exemplo da
[feature 007](specai/007-central-candidatos/spec.md):

| Etapa | O que está escrito |
|---|---|
| Regra, na spec | **RN05:** os dados de um candidato nunca são devolvidos a quem não é dono do imóvel que ele pediu |
| Critério, na spec | **CA01 (RN01, RN05):** acesso |
| Fase, no [plano](specai/007-central-candidatos/plan.md) | Fase 1, "Consultas na API". Atende: RN01, RN02, RN03, **RN05**, RN17 |
| [Teste e2e](api/test/interesse.e2e-spec.ts) | `CA01: outro proprietário não recebe nada do Pancho` |

### Features entregues

São 9 features, com 204 regras de negócio e 186 critérios de aceite, e mais de 800 testes automatizados.

| # | Feature | Regras | Critérios | Documentos |
|---|---|---|---|---|
| 001 | Cadastro de imóveis | 13 | 16 | [spec](specai/001-cadastro-imoveis/spec.md) · [plano](specai/001-cadastro-imoveis/plan.md) |
| 002 | Anúncio, com login, fotos e interesse em alugar | 38 | 35 | [spec](specai/002-anuncio-imoveis/spec.md) · [plano](specai/002-anuncio-imoveis/plan.md) |
| 003 | Notificações do proprietário | 15 | 16 | [spec](specai/003-notificacoes/spec.md) · [plano](specai/003-notificacoes/plan.md) |
| 004 | Endereço pelo CEP e mapa | 20 | 19 | [spec](specai/004-localizacao-imoveis/spec.md) · [plano](specai/004-localizacao-imoveis/plan.md) |
| 005 | Filtros nas listagens | 22 | 19 | [spec](specai/005-filtros-imoveis/spec.md) · [plano](specai/005-filtros-imoveis/plan.md) |
| 006 | Cadastro e perfil do proprietário | 19 | 17 | [spec](specai/006-cadastro-proprietario/spec.md) · [plano](specai/006-cadastro-proprietario/plan.md) |
| 007 | Candidatos em um lugar só | 21 | 16 | [spec](specai/007-central-candidatos/spec.md) · [plano](specai/007-central-candidatos/plan.md) |
| 008 | Paginação das listagens e dos candidatos | 25 | 20 | [spec](specai/008-paginacao/spec.md) · [plano](specai/008-paginacao/plan.md) |
| 009 | Conversa com o proprietário | 31 | 28 | [spec](specai/009-chat/spec.md) · [plano](specai/009-chat/plan.md) |

## A aplicação

O sistema aproxima quem tem imóvel de quem quer alugar. O visitante procura e demonstra interesse **sem criar conta**. O
proprietário entra com login, cuida dos anúncios e responde aos candidatos. Para conversar por dentro do sistema, os dois
usam o mesmo tipo de conta.

### Para quem procura

- Listagem com filtros por município, bairro, tipo, quartos e preço, que ficam no endereço da página.
- Tela do imóvel com galeria de fotos, mapa, detalhes e quem é o proprietário.
- Botão "Alugar", que envia nome, contato e mensagem direto ao proprietário. Quem tem conta pode entrar ali mesmo, em uma
  janela, para o proprietário também responder pela conversa.
- Conversa com o proprietário, para quem tem conta, pelo botão da tela ou pelo ícone ao lado do telefone dele. O login
  também é feito em uma janela.

![Tela de um imóvel, com galeria, mapa, detalhes e proprietário](docs/prints/imovel.webp)

### Para quem anuncia

**Candidatos:** os pedidos de todos os imóveis em uma tela, com filtro, busca e contato por WhatsApp, telefone ou
e-mail. O ícone de conversa funciona para quem enviou o pedido com login.

![Tela de candidatos, com filtro por imóvel, busca e botões de contato](docs/prints/candidatos.webp)

**Conversas:** uma por pessoa, sem ligação com um imóvel. O ícone do cabeçalho mostra quantas mensagens não foram lidas,
e a conversa aberta se atualiza sozinha.

**Meus imóveis e notificações:** cada anúncio mostra quantos candidatos tem, e o sino avisa quando chega um novo.

![Tela "Meus imóveis" com a lista de notificações aberta](docs/prints/meus-imoveis.webp)

**Cadastro de imóvel:** o CEP preenche o endereço, e o mapa acompanha o que foi digitado.

![Formulário de cadastro de imóvel com endereço preenchido e mapa](docs/prints/cadastro.webp)

### No celular

![Listagem, tela do imóvel e candidatos no celular](docs/prints/celular.webp)

<sub>As pessoas, os contatos e os anúncios dos prints são fictícios. Os créditos das fotos dos imóveis estão em
[api/exemplos/CREDITOS.md](api/exemplos/CREDITOS.md).</sub>

## Tecnologias

| Camada | O que usa |
|---|---|
| **API** | Node 24, NestJS 12, GraphQL *code first* com Apollo Server 5, TypeORM 1 |
| **Front** | Angular 22, com Standalone Components e signals, Apollo Client 4 e SCSS |
| **Banco** | PostgreSQL 17, com toda mudança feita por migration |
| **Linguagem** | TypeScript 6 nos dois lados |
| **Qualidade** | Vitest 5, Supertest, Oxlint e Prettier |
| **Ambiente** | Docker Compose. Node e Postgres rodam só em container |
| **Serviços externos** | ViaCEP (endereço), IBGE (municípios) e Google Maps (mapa, opcional) |

Algumas escolhas:

- **Contrato entre API e front:** o [`api/schema.gql`](api/schema.gql) é gerado pelo código e versionado, e as consultas
  do front seguem o que está nele.
- **Dinheiro:** é `numeric(12,2)` no banco e trafega como texto, sem passar por ponto flutuante.
- **Login:** a sessão fica em cookie `httpOnly`, e a senha é guardada com `scrypt`.

```
api/        API em NestJS, uma pasta por domínio em src/ e testes e2e em test/
web/        Front em Angular, uma pasta por domínio em src/app/
specai/     Spec e plano de cada feature
.claude/    Skills, agentes, hook e permissões do Claude Code
docker/     Arquivos de apoio do banco e do pgAdmin
scripts/    Verificação completa
```

## Como rodar

Você só precisa do Docker com o Compose.

```bash
cp .env.example .env    # só na primeira vez; troque a SENHA_PANCHO
docker compose up -d
```

| Serviço | Endereço |
|---|---|
| Front | http://localhost:4300, que abre no login |
| API (GraphiQL) | http://localhost:3100/graphql |
| Postgres | `localhost:5433`, usuário e banco `aluguel`, senha `DB_PASSWORD` do `.env` |

Na primeira vez, a instalação das dependências leva cerca de um minuto. Senhas, chaves e portas ficam no `.env`, que não
vai para o git. Variável nova entra também no `.env.example`, com valor fictício.

### Acesso

Quem procura imóvel só precisa de login para conversar com o proprietário: na tela de login, use "veja os imóveis". Três proprietários de exemplo já vêm prontos, todos com a `SENHA_PANCHO` do
seu `.env`:

| E-mail | Imóveis | Candidatos |
|---|---|---|
| `pancho@example.com` | 5 | nenhum |
| `marina@example.com` | 18 | 24, sendo 12 ainda não vistos |
| `tobias@example.com` | 6 | 4, sendo 1 ainda não visto |

A senha vale quando cada um é criado, na primeira vez que a API sobe; trocar a variável depois não muda a de quem já
existe.

Para anunciar como outro proprietário ou conversar com um deles, crie uma conta em "Cadastre-se", no cabeçalho. O sistema não envia e-mail, então o
endereço não é confirmado e não há como recuperar nem trocar a senha: quem a esquecer precisa criar outra conta, com
outro e-mail.

### Verificar

```bash
./scripts/check.sh        # tudo
./scripts/check.sh api    # só a API; use "web" para só o front
```

Roda formatação, lint, tipos, build, testes unitários e e2e.

<details>
<summary><strong>Mapa dos imóveis (opcional)</strong></summary>

O mapa é do Google. Sem chave, o lugar dele mostra "Mapa indisponível no momento", e o resto funciona. Para ver o mapa:

1. Crie uma [Maps Demo Key](https://developers.google.com/maps/demo-key), gratuita e sem cartão.
2. Preencha `CHAVE_GOOGLE_MAPS` no `.env` e rode `docker compose up -d`, que recria o front com a chave.

São 100 pedidos por dia para cada API do Google, e abrir a tela de um imóvel gasta 1 mapa e de 1 a 3 buscas de endereço.
A chave é só para testes: para publicar o sistema, seria preciso outra. Os imóveis de exemplo têm ruas fictícias, então
aparecem com "Localização aproximada", sem marcador.

O preenchimento do endereço pelo CEP usa o ViaCEP e não precisa de chave.

</details>

<details>
<summary><strong>Fotos enviadas</strong></summary>

Ficam em `api/arquivos/fotos/`, pasta ignorada pelo git. Se apagar o banco, apague essa pasta também: sem o banco, os
arquivos não têm mais uso.

</details>

<details>
<summary><strong>Ver o banco no pgAdmin</strong></summary>

Rode `docker compose up -d pgadmin` e abra http://localhost:5054. O servidor "Lab aluguel" já vem cadastrado, sem login.
Para parar, rode `docker compose stop pgadmin`: o `stop` e o `down` sem nome de serviço não incluem o pgAdmin.

</details>

## Próximas features

As regras centrais de contrato, cobrança e pagamento já estão na skill [`aluguel`](.claude/skills/aluguel/SKILL.md), à
espera das specs:

- [ ] Cadastro de inquilinos
- [ ] Contrato de aluguel, com bloqueio de períodos sobrepostos
- [ ] Geração das cobranças mensais
- [ ] Pagamento e atraso
