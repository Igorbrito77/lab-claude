# Plano 002: Anúncio de imóveis

Status: aprovado
Spec: `specai/002-anuncio-imoveis/spec.md`

## Antes de começar
- **Fase 2 depende de você:** ela cria a variável obrigatória `SENHA_PANCHO`. Sem ela no `.env`, nenhum comando `docker compose` roda, nem o `check.sh`. O Claude não tem acesso ao `.env`, então quem acrescenta a linha é você.
- **As telas de imóveis ficam fora do ar da fase 1 até a fase 4**, porque a API passa a exigir login antes de existir a tela dele. O cadastro pela tela volta na fase 5, junto com o envio de fotos.
- **A API em execução aplica cada migration assim que ela é registrada**, no banco de desenvolvimento. A fase 1 começa com uma cópia dele.

## Impacto

### Banco
Três migrations, uma por fase da API, e uma quarta na fase 8. Toda tabela tem `id` uuid como chave primária, menos `sessao`.

**`proprietario`** (fase 1)

| Coluna | Tipo | Observação |
|---|---|---|
| `nome` | varchar(120) | |
| `email` | varchar(254) | único, com `CHECK` de minúsculas |
| `senha_hash` | text | aceita nulo, que significa "ainda sem acesso" (D4); não aparece na API |

**`sessao`** (fase 1)

| Coluna | Tipo | Observação |
|---|---|---|
| `token_hash` | varchar(64) | chave primária |
| `proprietario_id` | uuid | chave estrangeira |
| `expira_em` | timestamptz | 8 horas depois do login |

**`imovel`** (fase 1) ganha `proprietario_id`, obrigatório, com chave estrangeira e índice. A migration cria a coluna aceitando nulo, passa os imóveis existentes para o Pancho e só então a torna obrigatória.

**`foto`** (fase 2)

| Coluna | Tipo | Observação |
|---|---|---|
| `proprietario_id` | uuid | quem enviou |
| `imovel_id` | uuid | nulo enquanto a foto não está em um imóvel |
| `ordem` | integer | nula junto com `imovel_id` (`CHECK`); única por imóvel; a menor é a capa |
| `tipo` | varchar(10) | `image/jpeg`, `image/png` ou `image/webp` |
| `criada_em` | timestamptz | |

**`interesse`** (fase 3)

| Coluna | Tipo | Observação |
|---|---|---|
| `imovel_id` | uuid | chave estrangeira sem exclusão em cascata, com índice |
| `nome` | varchar(120) | |
| `telefone` | varchar(11) | só dígitos |
| `email` | varchar(254) | com `CHECK` de minúsculas; único por imóvel (fase 8) |
| `mensagem` | varchar(1000) | aceita nulo |
| `criado_em` | timestamptz | define a ordem da lista |

### API
```graphql
# Sem login
entrar(dados: CredenciaisInput!): Proprietario!      # grava o cookie de sessão
sair: Boolean!
eu: Proprietario                                     # nulo sem login; só id e nome
anuncios: [Anuncio!]!
anuncio(id: ID!): Anuncio!
registrarInteresse(imovelId: ID!, dados: DadosInteresseInput!): Boolean!

# Só o proprietário logado, e só os imóveis dele
meusImoveis(situacao: SituacaoImovel! = ATIVO): [Imovel!]!   # era imoveis
meuImovel(id: ID!): Imovel!                                  # era imovel
candidatos(imovelId: ID!): [Candidato!]!
cadastrarImovel, editarImovel, inativarImovel, reativarImovel
```

`DadosImovelInput` ganha `fotos: [ID!]!`, a lista final de fotos na ordem. `Imovel` e `Anuncio` ganham `fotos: [Foto!]!`, com `id` e `url`.

| HTTP | Para quê |
|---|---|
| `POST /fotos` | Recebe um arquivo e devolve `id` e `url`. Exige login |
| `GET /fotos/:id` | Entrega a imagem |

Códigos de erro novos, no formato da 001:

| Código | Quando |
|---|---|
| `NAO_AUTENTICADO` | operação do proprietário sem sessão válida |
| `CREDENCIAIS_INVALIDAS` | e-mail ou senha errados, sem dizer qual |
| `FOTO_INVALIDA` | formato ou tamanho fora da regra |
| `IMOVEL_INDISPONIVEL` | anúncio ou interesse de imóvel inativo ou inexistente |
| `INTERESSE_NO_PROPRIO_IMOVEL` | o proprietário logado tenta alugar um imóvel seu |
| `INTERESSE_REPETIDO` | o e-mail já foi enviado para aquele imóvel |

Falta de foto e excesso de fotos usam o `DADOS_INVALIDOS` que já existe, com o campo `fotos`. Imóvel de outro proprietário responde `IMOVEL_NAO_ENCONTRADO`.

### Front
| Rota | Tela | Acesso |
|---|---|---|
| `/imoveis` | Listagem pública em cartões | todos |
| `/imoveis/:id` | Tela do imóvel, com galeria e formulário de interesse | todos |
| `/entrar` | Login | todos |
| `/meus-imoveis` | Cartões do dono, com ações | proprietário |
| `/meus-imoveis/novo` e `/meus-imoveis/:id/editar` | Formulário | proprietário |
| `/meus-imoveis/:id/candidatos` | Candidatos do imóvel | proprietário |

O cabeçalho mostra "Entrar" para o visitante, e "Meus imóveis", o nome e "Sair" para o proprietário.

### Infraestrutura
- `SENHA_PANCHO` no `docker-compose.yml` e no `.env.example`.
- `api/arquivos/`, com as fotos enviadas, no `.gitignore`.
- `/fotos` no `web/proxy.conf.json`.
- Nenhuma dependência nova na API nem no front.

### Invariantes tocadas (skill `aluguel`)
- **5 (não apagar):** interesse não tem operação de exclusão. Foto retirada de um imóvel é apagada depois (D3): não é registro com histórico.
- **6 (dinheiro):** o valor segue como texto em `Anuncio`, igual a `Imovel`.
- **1 a 4:** dependem de contrato e cobrança, e não são tocadas.

## Decisões técnicas
- **D1 - Sessão no banco, com cookie.** O login gera um token aleatório, enviado em cookie `HttpOnly` e `SameSite=Strict`; o banco guarda só o hash dele. "Sair" apaga a sessão de verdade, e não há segredo de assinatura para administrar, como haveria com JWT. A senha usa `scrypt`, do próprio Node. No login com e-mail inexistente o `scrypt` também roda, para o tempo de resposta não denunciar quais e-mails existem.
- **D2 - Tudo exige login, salvo o que for marcado `@Publico()`.** A proteção é global. Se alguém esquecer a marca em uma operação nova, ela nasce fechada, e não aberta.
- **D3 - Foto sobe antes, imóvel é gravado depois.** Ao salvar, a tela envia cada foto nova e depois manda a mutation com a lista final de ids. A API associa as fotos e grava o imóvel na mesma transação, então ou vale tudo ou nada. A foto que sobrar sem imóvel, por desistência ou remoção, é apagada nos envios seguintes, depois de 24 horas.
- **D4 - Carga do Pancho em duas partes.** A migration só cria o Pancho se já houver imóvel para ele receber, e sem senha. Ao subir, a API verifica se o Pancho não existe ou está sem senha; nesse caso grava, em uma transação, a senha e os 5 imóveis. Depois disso ela nunca mais mexe neles (RN34). A carga é chamada no `main.ts`, por onde os testes não passam, então o banco de teste fica limpo.
- **D5 - `Anuncio` é um tipo separado de `Imovel`.** Ele não tem logradouro, número, complemento nem CEP, então o visitante não consegue nem pedi-los (RN20). Limite: a descrição é texto livre, e o dono pode escrever o endereço nela.
- **D6 - Formato da foto pela assinatura do arquivo**, os primeiros bytes. Pega o texto renomeado do CA11 sem biblioteca. Limite: uma imagem corrompida, com começo válido, é aceita.
- **D7 - Interesse e inativação não se cruzam.** O envio trava a linha do imóvel ativo durante a gravação. Uma inativação simultânea acontece antes, e o envio é recusado, ou depois.
- **D8 - Combobox próprio para a cidade.** O `<datalist>` do navegador não garante a busca sem acento da RN29, e o `@angular/aria` traria dois pacotes por um campo só. O componente implementa o `FormValueControl` do Signal Forms, com teclado e leitor de tela.
- **D9 - IBGE chamado pelo navegador**, com espera máxima de 5 segundos e lista guardada em memória por UF. Falha ou demora libera o texto livre (RN31).
- **D10 - Imagem padrão fica no front.** A API devolve a lista de fotos vazia, e a tela decide o que mostrar (RN14).

## Fases

### Fase 1: API de login e dono do imóvel
> Atende: RN01, RN02, RN04, RN05, RN06, RN07, RN08, RN09, RN35

- [x] Cópia do banco de desenvolvimento com `pg_dump`, fora do repositório
- [x] `api/src/proprietario/`: entidade, `senha.ts` (gerar e conferir o hash) e módulo
- [x] `api/src/sessao/`: entidade, service, resolver com `entrar`, `sair` e `eu`, proteção global, `@Publico()` e `@ProprietarioLogado()`
- [x] `app.module.ts`: contexto do GraphQL com `req` e `res`, porque o padrão só entrega `req`, e proteção como `APP_GUARD`; `saude` marcada como pública
- [x] `imovel/`: `proprietarioId` na entidade; toda consulta e gravação filtrada pelo dono; `meusImoveis` e `meuImovel`; aviso de inativo só para o próprio dono (RN09)
- [x] Migration `CriaProprietarioESessao`: gerar, completar com a passagem dos imóveis para o Pancho, ler o SQL e só então registrar
- [x] Testes unitários de `senha.ts`; e2e com CA02, CA04, CA05, CA07, CA08, CA09 e a parte de API de CA01, CA06 e CA22
- [x] Testes e2e da 001 adaptados para rodar com login, sem remover nenhum
- [x] Migration testada em banco temporário com um imóvel já gravado (RN35 e início do CA15), revertida e reaplicada
- [x] `./scripts/check.sh api` verde

### Fase 2: API de fotos e carga do Pancho
> Atende: RN10, RN11, RN12, RN13, RN14, RN15, RN33, RN34

- [x] **Você:** acrescentar `SENHA_PANCHO=<senha>` ao `.env`
- [x] `docker-compose.yml`, `.env.example` e `.gitignore`
- [x] `api/src/foto/`: entidade, `assinatura.ts` (reconhece JPEG, PNG e WebP), service que grava e lê os arquivos, e controller com `POST` e `GET`
- [x] Limpeza das fotos sem imóvel há mais de 24 horas, a cada envio
- [x] `imovel/`: `fotos` no input, com máximo de 10 e sem repetição; associação na transação; ao menos uma no cadastro; recusa se a edição tirar todas; foto de outro dono ou de outro imóvel recusada
- [x] Migration `CriaFoto`
- [x] `api/exemplos/`: dados dos 5 imóveis, com endereços fictícios, as fotos e `CREDITOS.md` com autor, licença e origem de cada uma
- [x] `api/src/exemplos/`: carga inicial, chamada no `main.ts`; pula o imóvel cujo endereço já exista
- [x] `vitest.config.e2e.ts`: pasta de fotos temporária, para os testes não tocarem na de desenvolvimento
- [x] Testes unitários de `assinatura.ts`; e2e com CA10, CA11, CA12, CA13, CA14, CA15 e CA32, e a limpeza das fotos sem imóvel
- [x] Conferir no banco de desenvolvimento: Pancho com 6 imóveis
- [x] `./scripts/check.sh api` verde

### Fase 3: API de anúncios e interesse
> Atende: RN16, RN18, RN19, RN20, RN22, RN23, RN24, RN25, RN26, RN27

- [x] `api/src/anuncio/`: tipo `Anuncio`, `anuncios` e `anuncio`, buscando do banco só as colunas públicas
- [x] `api/src/interesse/`: entidade, input com as regras da tabela da spec, `registrarInteresse` e `candidatos`
- [x] Migration `CriaInteresse`
- [x] Testes unitários do input; e2e com CA17, CA21, CA24, CA25 e CA26, e a parte de API de CA20 e CA23
- [x] Teste do contrato: a lista de operações do `schema.gql` é a esperada, sem exclusão de imóvel nem de interesse
- [x] `./scripts/check.sh api` verde

### Fase 4: Login na tela e "Meus imóveis"
> Atende: RN01, RN02, RN03, RN07, RN14, RN17, RN21

- [x] `web/src/app/sessao/`: service com o proprietário logado, tela `/entrar` e proteção das rotas
- [x] Resposta `NAO_AUTENTICADO` em qualquer pedido leva ao login; entrar e sair limpam o cache do Apollo, para um dono não ver dados de outro
- [x] Cabeçalho conforme o login
- [x] `web/src/app/comum/cartao-imovel/`: cartão com foto, usado nas duas listagens, e a grade de até 4 colunas
- [x] `web/public/sem-foto.svg`: imagem padrão
- [x] `imoveis/lista/`: a tabela vira cartões, com endereço completo e as ações da 001; rotas passam para `/meus-imoveis`
- [x] Testes: CA01, CA02, CA03, CA06, CA07, CA15 e CA22; os da listagem da 001 adaptados de tabela para cartão
- [x] `./scripts/check.sh web` verde e telas conferidas no navegador

### Fase 5: Formulário com fotos, UF e cidade
> Atende: RN10, RN11, RN12, RN13, RN28, RN29, RN30, RN31, RN32

- [x] `imoveis/formulario/`: seleção de fotos com miniatura, remoção e aviso por arquivo; formato e tamanho avisados já na escolha
- [x] Ao salvar, envia as fotos novas e depois a mutation; a foto já aceita não é reenviada se a pessoa precisar corrigir algo
- [x] `web/src/app/comum/erro-api.ts` passa a ler também o erro do envio de foto
- [x] `web/src/app/comum/cidades.service.ts`: consulta ao IBGE (D9)
- [x] `web/src/app/comum/combobox/`: campo com lista filtrada (D8)
- [x] UF antes de Cidade; trocar a UF limpa a cidade, mas abrir a edição não
- [x] Testes: CA10, CA11, CA14, CA15, CA27, CA28, CA29, CA30 e CA31, com `createObjectURL` simulado, porque o ambiente de teste não tem
- [x] `./scripts/check.sh web` verde e telas conferidas no navegador, com o IBGE real

### Fase 6: Listagem pública, tela do imóvel e candidatos
> Atende: RN03, RN16, RN17, RN18, RN19, RN20, RN22, RN23, RN24, RN25, RN26

- [x] `web/src/app/anuncios/lista/`: carregando, vazio, erro e sucesso; "Cadastrar imóvel" só para quem está logado
- [x] `web/src/app/anuncios/detalhe/`: galeria com miniaturas e botões de anterior e próxima, informações e aviso de imóvel indisponível
- [x] `web/src/app/anuncios/interesse/`: formulário aberto na própria tela pelo botão "Alugar", com confirmação ao enviar
- [x] `web/src/app/imoveis/candidatos/`: lista do mais recente para o mais antigo, com mensagem quando não há nenhum
- [x] Testes: CA03, CA13, CA17, CA19, CA20, CA23, CA24 e CA25
- [x] `./scripts/check.sh web` verde e telas conferidas no navegador, incluindo o CA18

### Fase 7: Conferência final
> Atende: RN15 e o fluxo completo

- [x] CA16: `docker compose down`, `up -d` e fotos ainda visíveis
- [x] Fluxo completo no navegador, com computador e celular: visitante envia interesse, Pancho entra e vê o candidato
- [x] `README.md`: `SENHA_PANCHO`, acesso do Pancho e onde ficam as fotos
- [x] `specai/001-cadastro-imoveis/spec.md`: aviso no topo de que a 002 alterou parte das regras
- [x] `./scripts/check.sh` completo verde

### Fase 8: Ajustes depois do primeiro uso
> Atende: RN36, RN37, RN38

- [x] API: `Anuncio.meu`, calculado pelo login de quem pede; recusa do interesse do dono no próprio imóvel
- [x] Migration `ImpedeInteresseRepetido`: e-mail em minúsculas e único por imóvel, garantido no banco
- [x] `anuncios/interesses-enviados.ts`: o navegador lembra dos imóveis já pedidos, só pelo id
- [x] `anuncios/detalhe/`: para o dono, "Ver candidatos" no lugar de "Alugar"; para quem já pediu, botão bloqueado com a dica
- [x] Testes: CA33, CA34 e CA35, com dois envios simultâneos iguais
- [x] `./scripts/check.sh` verde e telas conferidas no navegador

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01, CA02, CA06, CA07 | fase 1 | fase 4 |
| CA04, CA05, CA08, CA09 | fase 1 | |
| CA10, CA11, CA14 | fase 2 | fase 5 |
| CA12, CA32 | fase 2 | |
| CA13 | fase 2 | fase 6 |
| CA15 | fases 1 e 2 | fases 4 e 5 |
| CA17, CA20, CA23, CA24, CA25 | fase 3 | fase 6 |
| CA21, CA26 | fase 3 | |
| CA03 | | fases 4 e 6 |
| CA22 | fase 1 | fase 4 |
| CA19 | | fase 6 |
| CA27 a CA31 | | fase 5 |
| CA16 | | fase 7, manual |
| CA33, CA34 | fase 8 | fase 8 |
| CA35 | | fase 8 |
| CA18 | | fase 6, manual |

Como na 001, não há teste automatizado de navegador. O que depende de layout é conferido em capturas de tela.

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: proteção global com `@Publico()` (D2), contexto do GraphQL sem `res` por padrão, conceitos de proprietário, interesse e candidato na skill `aluguel`.

Ressalvas aceitas:
-
