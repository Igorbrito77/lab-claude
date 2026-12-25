# Plano 006: Cadastro e perfil do proprietário

Status: aprovado
Spec: `specai/006-cadastro-proprietario/spec.md`

## Antes de começar
- **A API em execução aplica a migration assim que ela é registrada**, no banco de desenvolvimento. A fase 1 começa com uma cópia dele.
- Branch `feature/006-cadastro-proprietario`, a partir do commit `1680f38`, que já tem o cabeçalho e o login novos.
- Nenhuma variável nova no `.env` e nenhuma dependência nova.

## Impacto

### Banco
Uma migration, sem tabela nova. O Pancho continua como está: os campos novos dele ficam vazios.

| Tabela | Coluna | Tipo | Observação |
|---|---|---|---|
| `proprietario` | `telefone` | varchar(11) | só dígitos |
| `proprietario` | `apresentacao` | varchar(1000) | |
| `foto` | `de_perfil` | boolean | falso nas que já existem; no máximo uma verdadeira por proprietário (`UQ_foto_perfil`) |

O e-mail já é único e sempre em minúsculas no banco (`UQ_proprietario_email` e `CK_proprietario_email`), o que garante a RN04 em envios simultâneos.

### API
```graphql
# Sem login
cadastrarProprietario(dados: DadosCadastroInput!): Proprietario!   # grava o cookie de sessão, como "entrar"
type Anuncio { proprietario: PerfilPublico! }                      # campo novo

# Só o proprietário logado, e só o próprio perfil
meuPerfil: Perfil!
editarPerfil(dados: DadosPerfilInput!): Perfil!   # substitui todos os dados: opcional não enviado fica vazio

input DadosCadastroInput { nome: String!  email: String!  senha: String!  telefone: String }
input DadosPerfilInput   { nome: String!  telefone: String  apresentacao: String  foto: ID }

type Perfil        { nome  email  telefone  apresentacao  foto: Foto }
type PerfilPublico { nome  telefone  apresentacao  foto: Foto  anunciaDesde: DateTime!  imoveisAtivos: Int! }
```
`Proprietario` continua só com `id` e `nome`.

Um código de erro novo: `EMAIL_JA_CADASTRADO`. Os demais usam `DADOS_INVALIDOS`, `FOTO_INVALIDA` e `NAO_AUTENTICADO`, que já existem.

### Front
| Onde | Mudança |
|---|---|
| Cabeçalho | Visitante: "Entrar" e "Cadastre-se". Logado: o nome leva a "Meu perfil" |
| `/entrar` | "Ainda não tem conta? Cadastre-se" |
| `/cadastro` (rota nova) | Mesmo visual do login, sem cabeçalho |
| `/meu-perfil` (rota nova) | Formulário do perfil, com foto |
| `/imoveis/:id` | Seção "Proprietário" no fim da tela |

### Invariantes tocadas (skill `aluguel`)
- **5 (não apagar):** nenhuma operação apaga conta. A limpeza só remove arquivo de foto sem uso, como hoje.
- **1 a 4 e 6:** dependem de contrato, cobrança e dinheiro, e não são tocadas.

## Decisões técnicas
- **D1 - Três tipos para o mesmo proprietário.** `Proprietario` (quem está logado), `Perfil` (o dono vê) e `PerfilPublico` (qualquer pessoa vê). Um tipo só, com o e-mail escondido por condição, vazaria no primeiro descuido. Com tipos separados, o e-mail nem existe no contrato público (RN18), como já acontece com `Imovel` e `Anuncio`.
- **D2 - O perfil público só existe dentro de `Anuncio`.** Não há consulta de proprietário por id, então quem só tem imóvel inativo fica fora do alcance sem precisar de regra extra. A tela da listagem não pede o campo, para não fazer uma consulta por cartão.
- **D3 - "Anuncia desde" e a quantidade são calculados na hora, em uma consulta só** aos imóveis do dono. Guardar esses números exigiria atualizá-los ao cadastrar, inativar e reativar.
- **D4 - A foto do perfil é marcada na própria `foto`, que já sabe quem a enviou.** O banco garante no máximo uma por proprietário, e não há como um perfil apontar para a foto de outro (RN13). A limpeza automática passa a poupar a marcada (RN12). *Mudou na execução:* o plano previa `proprietario.foto_id`, mas as duas tabelas passariam a se referenciar em círculo, e limpar `foto` em cascata, como os testes fazem, apagaria todas as contas.
- **D5 - Uma foto do perfil pode estar também em um imóvel do mesmo dono.** As duas situações convivem: tirar de uma não afeta a outra, e o arquivo só é apagado quando não está em nenhuma.
- **D6 - Quem decide se o e-mail já existe é o banco.** A API tenta gravar e traduz a recusa da restrição única. Consultar antes falharia com dois envios simultâneos (CA06). Vale também para conta ainda sem senha: ninguém assume o e-mail do Pancho antes da carga inicial.
- **D7 - Abrir a sessão vira uma função do `SessaoService`**, usada pelo login e pelo cadastro. Assim os dois têm o mesmo cookie e as mesmas 8 horas.
- **D8 - As regras de telefone e e-mail passam a ser compartilhadas** com o formulário de interesse, na API (`comum/campos.ts`) e no front (`comum/regras.ts`). Hoje elas estão escritas dentro dele, e o cadastro e o perfil precisam das mesmas.
- **D9 - Login e cadastro usam o mesmo arquivo de estilo.** A capa são três linhas de HTML, então um componente só para ela não compensa.
- **D10 - Abaixo de 480 px, o nome do sistema vira só o ícone no cabeçalho**, com o texto mantido para leitor de tela. Pela conta de larguras, com 375 px não cabem o nome, "Entrar" e "Cadastre-se" na mesma linha. No celular, o proprietário logado vê a inicial dele, que leva ao perfil; hoje ela fica escondida.
- **D11 - O aviso de conta criada vai no `info` da navegação**, e não no endereço. Some ao recarregar e não aparece para quem receber o link. *Mudou na execução:* o plano previa o `state`, mas ele fica no histórico, e o Angular o devolve ao recarregar.
- **D12 - A foto é enviada ao salvar o perfil**, com o mesmo serviço das fotos do imóvel. Escolher e desistir não deixa arquivo no servidor.

## Fases
A ordem deixa cada fase utilizável sozinha: o cadastro vem por último na tela porque leva a "Meu perfil", que precisa existir antes.

### Fase 1: Conta e perfil na API
> Atende: RN02, RN03, RN04, RN06, RN08, RN09, RN10, RN11, RN12, RN13 (na API)

- [x] Cópia do banco de desenvolvimento com `pg_dump`, fora do repositório
- [x] `api/src/proprietario/proprietario.entity.ts` e `foto.entity.ts`: as colunas novas, sem expor nenhuma em `Proprietario` (D1, D4)
- [x] Migration `AcrescentaPerfilDoProprietario`: gerar, ler o SQL e só então registrar no `index.ts`
- [x] `api/src/comum/campos.ts`: telefone e e-mail saem de `dados-interesse.input.ts` sem mudar de comportamento (D8); os testes atuais do interesse continuam iguais
- [x] `api/src/sessao/sessao.service.ts`: abrir a sessão separado de conferir a senha (D7)
- [x] `api/src/proprietario/`: módulo, service, resolver, `perfil.model.ts`, `dto/dados-cadastro.input.ts` e `dto/dados-perfil.input.ts`, com teste das regras de cada input; `EMAIL_JA_CADASTRADO` (D6)
- [x] `api/src/foto/foto.service.ts`: a limpeza poupa a foto em uso em perfil (D4)
- [x] Testes e2e em `api/test/proprietario.e2e-spec.ts`: CA06, CA12 e a parte de API de CA02, CA03, CA05, CA09, CA10 e CA11; conta sem senha não é assumida pelo cadastro (D6); a senha nova não fica legível no banco
- [x] `api/test/sessao.e2e-spec.ts` e `imovel.e2e-spec.ts`: as três operações novas entram nas listas de públicas e de restritas
- [x] Migration testada em banco temporário com o Pancho já gravado, revertida e reaplicada
- [x] `./scripts/check.sh api` verde

### Fase 2: Seção do proprietário na tela do imóvel
> Atende: RN14, RN15, RN16, RN17, RN18, RN19

- [x] `api/src/proprietario/perfil-publico.model.ts` e service: dados públicos, "anuncia desde" e quantidade (D3)
- [x] `api/src/anuncio/anuncio.resolver.ts`: campo `proprietario` (D2)
- [x] Testes e2e em `api/test/anuncio.e2e-spec.ts`: a parte de API de CA13, CA14 e CA16; e os campos de `PerfilPublico` conferidos um a um, para um campo novo não ficar público sem ninguém notar
- [x] `web/src/app/comum/formato.ts`: mês e ano por extenso, com teste
- [x] `web/src/app/anuncios/proprietario/`: a seção, com foto ou inicial, e a apresentação como texto comum, com as quebras de linha
- [x] `anuncios.query.ts`, `imovel.model.ts`, `imovel.exemplo.ts` e `detalhe-anuncio.html`: o campo novo e a seção abaixo das colunas atuais
- [x] Testes: CA13, CA14 e CA15; o que a tela já faz continua coberto pelos testes de hoje
- [x] `./scripts/check.sh` verde

### Fase 3: Tela "Meu perfil"
> Atende: RN03, RN07, RN08, RN09, RN10, RN11

- [x] `web/src/app/comum/regras.ts`: obrigatório, telefone e e-mail saem do formulário de interesse (D8)
- [x] `web/src/app/perfil/`: consulta, mutation, service e formulário, com carregando, erro e sucesso; e-mail só para leitura; aviso do que é público
- [x] Foto: escolher, ver antes de salvar, trocar e remover, com o envio ao salvar (D12). Recusa aparece junto da foto, e o resto do formulário não se perde
- [x] `sessao.service.ts`: o nome no cabeçalho muda ao salvar, sem entrar de novo
- [x] `app.routes.ts`: `/meu-perfil` com `exigirLogin`; `app.html`: nome e inicial levam a ele, inclusive no celular (D10)
- [x] Testes: CA10, CA11 e a parte de tela de CA08 e CA09; falha de conexão ao salvar mantém o que foi digitado
- [x] `./scripts/check.sh web` verde

### Fase 4: Tela de cadastro
> Atende: RN01, RN02, RN03, RN04, RN05, RN07

- [x] `web/src/app/sessao/cadastro/`: formulário com confirmação de senha e aviso do que é público; o e-mail repetido mostra o motivo no campo e o caminho para entrar
- [x] `web/src/app/sessao/`: estilo compartilhado com o login (D9), `cadastrar` no service, e a tela sem cabeçalho em `app.scss`
- [x] `exigir-login.ts`: guarda que leva quem já está logado a "Meus imóveis" (RN05)
- [x] `entrar.html`, `app.html` e `app.scss`: caminhos até o cadastro, e a marca só com o ícone abaixo de 480 px (D10)
- [x] `perfil/`: aviso de conta criada, com o caminho para cadastrar o primeiro imóvel (D11)
- [x] Testes: CA04, CA07 e a parte de tela de CA01, CA02, CA03, CA05 e CA08
- [x] `./scripts/check.sh web` verde

### Fase 5: Conferência final
> Atende: o fluxo completo

- [x] No navegador, em um ambiente separado do seu, para não criar contas nem alterar o Pancho: CA02, CA05, CA10 e CA11
- [x] CA01 e CA17 com capturas em 1280 px e 375 px; cabeçalho também em 480 px e 768 px, com visitante e com proprietário logado
- [x] Só com o teclado, criar a conta e salvar o perfil
- [x] `specai/002-anuncio-imoveis/spec.md`: aviso no topo de que a 006 mudou a P1, a RN04 e a RN18
- [x] `README.md`: criação de conta na parte de acesso, com o limite da senha esquecida
- [x] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01 | | fase 4, e no navegador na fase 5, porque depende de layout |
| CA02, CA05 | fase 1 | fase 4, e no navegador na fase 5 |
| CA03 | fase 1 | fase 4 |
| CA04, CA07 | | fase 4 |
| CA06, CA12 | fase 1 | |
| CA08 | | fases 3 e 4 |
| CA09 | fase 1 | fase 3 |
| CA10, CA11 | fase 1 | fase 3, e no navegador na fase 5 |
| CA13, CA14 | fase 2 | fase 2 |
| CA15 | | fase 2 |
| CA16 | fase 2 | |
| CA17 | | fase 5, no navegador, porque depende de layout |

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: tipo separado para o que é público (D1), todo uso novo de `foto` precisa entrar na limpeza automática, e referência em círculo faz `TRUNCATE ... CASCADE` apagar mais do que parece (D4), e o exemplo vivo de formulário com foto única.

Ressalvas aceitas:
-
