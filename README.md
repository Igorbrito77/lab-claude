# Property rental lab

**English** · [Português](README.pt-BR.md)

Web application for listing and renting properties, built from scratch **with Claude Code**. It is a study project with two
goals: to have a system that works, and to practice an organized way of developing with AI, in which every feature goes
through a spec, a plan, execution and verification.

![Property listing on a computer and a property page on a phone](docs/prints/capa.webp)

The interface, the specs and the files that guide Claude are in Portuguese.

**In this README:** [How it was built with Claude Code](#how-it-was-built-with-claude-code) ·
[The application](#the-application) · [Technologies](#technologies) · [Running the project](#running-the-project) ·
[Upcoming features](#upcoming-features)

## How it was built with Claude Code

The AI writes the code, but it does not decide on its own what to build. The repository holds what it needs to know, the
path every feature follows and the limits on what it can do.

### The path of a feature

```mermaid
flowchart LR
    A["Spec<br/>what to do"] -->|dev approves| B["Plan<br/>how to do it"]
    B -->|dev approves| C["Execution<br/>one phase at a time"]
    C --> D["Verification<br/>check.sh and reviewers"]
    D -->|next phase| C
    D --> E["Harvest<br/>lessons learned<br/>go into the skills"]
    E -.->|next feature| A
```

1. **Spec:** numbered business rules (`RN`, from *regra de negócio*) and acceptance criteria (`CA`, from *critério de
   aceite*). Anything ambiguous becomes a question, not an assumption.
2. **Plan:** impact on the database, the API and the front end, technical decisions and phases. Each phase says which
   rules it covers.
3. **Execution:** one phase at a time, with its tests.
4. **Verification:** `./scripts/check.sh` must pass at the end of each phase. At the end of the feature, Claude offers to
   run the reviewer agents.
5. **Harvest:** the `colhedor` (harvester) agent saves in the skills whatever is useful for future features.

### The pieces

| Piece | Where | Role |
|---|---|---|
| **Instructions** | [`CLAUDE.md`](CLAUDE.md) | What Claude reads in every session: structure, commands, workflow and rules. It is short on purpose |
| **Skills** | [`.claude/skills/`](.claude/skills) | Knowledge by subject, loaded only when the subject comes up |
| **Specs and plans** | [`specai/`](specai) | One folder per feature, based on [templates](specai/_templates) |
| **Agents** | [`.claude/agents/`](.claude/agents) | Review and harvest, each with one role and only the tools it needs |
| **Hook** | [`.claude/hooks/`](.claude/hooks) | Blocks any `git push` made by Claude. Publishing is always the developer's decision |
| **Permissions** | [`.claude/settings.json`](.claude/settings.json) | Allows everyday commands and prevents reading the `.env` |
| **Verification** | [`scripts/check.sh`](scripts/check.sh) | One command for formatting, lint, types, build and tests. Nothing is done until it passes |

**Skills**

| Skill | What it teaches |
|---|---|
| [`aluguel`](.claude/skills/aluguel/SKILL.md) (rental) | Business rules. Example: a property never has two contracts with overlapping periods |
| [`backend`](.claude/skills/backend/SKILL.md) | API conventions: organization, migrations, secrets and tests |
| [`frontend`](.claude/skills/frontend/SKILL.md) | Angular conventions: components, state and GraphQL queries |
| [`visual`](.claude/skills/visual/SKILL.md) | Visual standard: colors, ready-made pieces, interface text and accessibility |

Each skill separates **invariants**, which can never be broken, from **pitfalls**, which are easy mistakes to make.

**Agents**

| Agent | Question it answers |
|---|---|
| [`revisor-aceite`](.claude/agents/revisor-aceite.md) (acceptance reviewer) | Does the feature do what the spec asked for? It checks the running application, not the code |
| [`revisor-invariantes`](.claude/agents/revisor-invariantes.md) (invariant reviewer) | Does the change break any rule in the skills? It only reports an issue with the rule number and the line of code |
| [`colhedor`](.claude/agents/colhedor.md) (harvester) | What did this feature teach that is worth keeping? It only writes to the skills |

### From rule to test

The rule number follows the feature from start to finish. An example from
[feature 007](specai/007-central-candidatos/spec.md), translated:

| Stage | What is written |
|---|---|
| Rule, in the spec | **RN05:** an applicant's data is never returned to anyone who does not own the property they asked about |
| Criterion, in the spec | **CA01 (RN01, RN05):** access |
| Phase, in the [plan](specai/007-central-candidatos/plan.md) | Phase 1, "API queries". Covers: RN01, RN02, RN03, **RN05**, RN17 |
| [e2e test](api/test/interesse.e2e-spec.ts) | `CA01: another owner gets nothing from Pancho` |

### Features delivered

There are 9 features, with 204 business rules and 186 acceptance criteria, and more than 800 automated tests.

| # | Feature | Rules | Criteria | Documents |
|---|---|---|---|---|
| 001 | Property registration | 13 | 16 | [spec](specai/001-cadastro-imoveis/spec.md) · [plan](specai/001-cadastro-imoveis/plan.md) |
| 002 | Listings, with login, photos and interest in renting | 38 | 35 | [spec](specai/002-anuncio-imoveis/spec.md) · [plan](specai/002-anuncio-imoveis/plan.md) |
| 003 | Owner notifications | 15 | 16 | [spec](specai/003-notificacoes/spec.md) · [plan](specai/003-notificacoes/plan.md) |
| 004 | Address from the postal code and map | 20 | 19 | [spec](specai/004-localizacao-imoveis/spec.md) · [plan](specai/004-localizacao-imoveis/plan.md) |
| 005 | Listing filters | 22 | 19 | [spec](specai/005-filtros-imoveis/spec.md) · [plan](specai/005-filtros-imoveis/plan.md) |
| 006 | Owner sign-up and profile | 19 | 17 | [spec](specai/006-cadastro-proprietario/spec.md) · [plan](specai/006-cadastro-proprietario/plan.md) |
| 007 | All applicants in one place | 21 | 16 | [spec](specai/007-central-candidatos/spec.md) · [plan](specai/007-central-candidatos/plan.md) |
| 008 | Pagination of listings and applicants | 25 | 20 | [spec](specai/008-paginacao/spec.md) · [plan](specai/008-paginacao/plan.md) |
| 009 | Chat with the owner | 31 | 28 | [spec](specai/009-chat/spec.md) · [plan](specai/009-chat/plan.md) |

## The application

The system brings together people who have a property and people who want to rent one. Visitors search and show interest
**without creating an account**. Owners log in, manage their listings and reply to applicants. To chat inside the system,
both use the same type of account.

### For people looking for a property

- Listing with filters by city, neighborhood, type, bedrooms and price, which are kept in the page address.
- Property page with a photo gallery, map, details and information about the owner.
- An "Alugar" (Rent) button, which sends a name, contact details and a message straight to the owner. People who have an
  account can log in right there, in a dialog, so the owner can also reply in the chat.
- Chat with the owner, for people who have an account, from the button on the page or the icon next to the owner's phone
  number. Logging in also happens in a dialog.

![Property page, with gallery, map, details and owner](docs/prints/imovel.webp)

### For people listing a property

**Applicants:** requests for every property on one screen, with a filter, search and contact by WhatsApp, phone or email.
The chat icon works for people who were logged in when they sent the request.

![Applicants screen, with a property filter, search and contact buttons](docs/prints/candidatos.webp)

**Chats:** one per person, not tied to a property. The header icon shows how many messages are unread, and the open chat
updates by itself.

**My properties and notifications:** each listing shows how many applicants it has, and the bell lets the owner know when
a new one arrives.

!["My properties" screen with the notification list open](docs/prints/meus-imoveis.webp)

**Property registration:** the postal code fills in the address, and the map follows what is typed.

![Property registration form with the address filled in and the map](docs/prints/cadastro.webp)

### On mobile

![Listing, property page and applicants on a phone](docs/prints/celular.webp)

<sub>The people, contacts and listings in the screenshots are fictional. Credits for the property photos are in
[api/exemplos/CREDITOS.md](api/exemplos/CREDITOS.md).</sub>

## Technologies

| Layer | What it uses |
|---|---|
| **API** | Node 24, NestJS 12, *code first* GraphQL with Apollo Server 5, TypeORM 1 |
| **Front end** | Angular 22, with Standalone Components and signals, Apollo Client 4 and SCSS |
| **Database** | PostgreSQL 17, with every change made through a migration |
| **Language** | TypeScript 6 on both sides |
| **Quality** | Vitest 5, Supertest, Oxlint and Prettier |
| **Environment** | Docker Compose. Node and Postgres run only in containers |
| **External services** | ViaCEP (address), IBGE (cities) and Google Maps (map, optional) |

Some of the choices:

- **Contract between the API and the front end:** [`api/schema.gql`](api/schema.gql) is generated from the code and
  versioned, and the front end's queries follow it.
- **Money:** it is `numeric(12,2)` in the database and travels as text, never as floating point.
- **Login:** the session is kept in an `httpOnly` cookie, and the password is stored with `scrypt`.

```
api/        NestJS API, one folder per domain in src/ and e2e tests in test/
web/        Angular front end, one folder per domain in src/app/
specai/     Spec and plan for each feature
.claude/    Claude Code skills, agents, hook and permissions
docker/     Support files for the database and pgAdmin
scripts/    Full verification
```

## Running the project

All you need is Docker with Compose.

```bash
cp .env.example .env    # only the first time; change SENHA_PANCHO
docker compose up -d
```

| Service | Address |
|---|---|
| Front end | http://localhost:4300, which opens on the login page |
| API (GraphiQL) | http://localhost:3100/graphql |
| Postgres | `localhost:5433`, user and database `aluguel`, password `DB_PASSWORD` from the `.env` |

The first time, installing the dependencies takes about a minute. Passwords, keys and ports are in the `.env`, which is
not committed to git. Any new variable also goes in `.env.example`, with a made-up value.

### Access

People looking for a property only need to log in to chat with the owner: on the login screen, use "veja os imóveis" (see
the properties). Three sample owners are ready to use, all with the `SENHA_PANCHO` password from your `.env`:

| Email | Properties | Applicants |
|---|---|---|
| `pancho@example.com` | 5 | none |
| `marina@example.com` | 18 | 24, of which 12 have not been seen yet |
| `tobias@example.com` | 6 | 4, of which 1 has not been seen yet |

The password is set when each owner is created, the first time the API starts. Changing the variable later does not change
the password of owners that already exist.

To list properties as another owner or chat with one of them, create an account under "Cadastre-se" (Sign up), in the
header. The system does not send emails, so the address is not confirmed and the password cannot be recovered or changed:
anyone who forgets it needs to create another account, with another email.

### Verification

```bash
./scripts/check.sh        # everything
./scripts/check.sh api    # only the API; use "web" for the front end only
```

It runs formatting, lint, types, build, unit tests and e2e tests.

<details>
<summary><strong>Property map (optional)</strong></summary>

The map comes from Google. Without a key, its place shows "Mapa indisponível no momento" (Map unavailable at the moment),
and everything else works. To see the map:

1. Create a [Maps Demo Key](https://developers.google.com/maps/demo-key), which is free and needs no credit card.
2. Fill in `CHAVE_GOOGLE_MAPS` in the `.env` and run `docker compose up -d`, which recreates the front end with the key.

There is a limit of 100 requests a day for each Google API, and opening a property page uses 1 map and 1 to 3 address
searches. The key is only for testing: publishing the system would require a different one. The sample properties have
made-up streets, so they appear with "Localização aproximada" (Approximate location), without a marker.

Filling in the address from the postal code uses ViaCEP and needs no key.

</details>

<details>
<summary><strong>Uploaded photos</strong></summary>

They are kept in `api/arquivos/fotos/`, a folder ignored by git. If you delete the database, delete this folder too:
without the database, the files are no longer used.

</details>

<details>
<summary><strong>Viewing the database in pgAdmin</strong></summary>

Run `docker compose up -d pgadmin` and open http://localhost:5054. The "Lab aluguel" server is already set up, with no
login. To stop it, run `docker compose stop pgadmin`: `stop` and `down` without a service name do not include pgAdmin.

</details>

## Upcoming features

The main rules for contracts, charges and payments are already in the [`aluguel`](.claude/skills/aluguel/SKILL.md) skill,
waiting for their specs:

- [ ] Tenant registration
- [ ] Rental contract, blocking overlapping periods
- [ ] Monthly charge generation
- [ ] Payments and late payments
