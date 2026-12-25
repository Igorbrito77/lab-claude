# Spec 002: Anúncio de imóveis

Status: aprovada

> Alterada em parte pela [spec 004](../004-localizacao-imoveis/spec.md): o visitante passa a ver rua e número
> (RN20, CA21 e P3), e o CEP preenche UF e cidade (RN29 e RN30). Veja lá a seção "O que muda nas specs
> anteriores".
>
> Alterada em parte pela [spec 005](../005-filtros-imoveis/spec.md): as duas listagens ganham filtros (RN16 e
> RN21), que aqui estavam fora do escopo.
>
> Alterada em parte pela [spec 006](../006-cadastro-proprietario/spec.md): qualquer pessoa cria a própria conta
> (P1), o perfil também exige login (RN04) e a tela do imóvel mostra quem é o proprietário (RN18).
>
> Alterada em parte pela [spec 007](../007-central-candidatos/spec.md): os candidatos de todos os imóveis ficam em uma
> tela só (RN26), e "Meus imóveis" mostra quantos cada um tem (RN21).
>
> Alterada em parte pela [spec 008](../008-paginacao/spec.md): as duas listagens mostram 16 imóveis por página (RN16 e
> RN21), e os dados de exemplo ganham mais dois proprietários (RN33).
>
> Alterada em parte pela [spec 009](../009-chat/spec.md): a conta também serve a quem quer alugar, e a tela do imóvel
> oferece conversar com o proprietário (RN18). O login pedido por uma conversa volta a ela (RN01), e quem já conversa
> sobre um imóvel inativo ainda vê capa, tipo, bairro e cidade dele (RN19).

## Motivação
Hoje qualquer pessoa que abre a aplicação pode cadastrar e alterar imóveis, e quem quer alugar não tem o que
fazer nela. Esta feature separa os dois públicos: o proprietário entra com login e cuida dos próprios imóveis;
quem procura imóvel vê os anúncios com fotos e deixa seus dados, sem criar conta, para o proprietário entrar
em contato.

## Escopo
1. Login de proprietário.
2. Fotos dos imóveis, guardadas na máquina local.
3. Listagem em cartões e tela do imóvel com galeria.
4. Botão "Alugar", com formulário de interesse, e consulta dos candidatos pelo proprietário.
5. UF antes de Cidade, com as cidades listadas conforme a UF.
6. Dados de exemplo: o proprietário Pancho e 5 imóveis.

## Fora do escopo
- Criação de conta, recuperação e troca de senha (P1).
- Login para quem quer alugar.
- Envio de e-mail ou mensagem. O contato com o candidato é feito fora do sistema.
- Cadastro de inquilino e contrato. Candidato não é inquilino: só demonstrou interesse.
- Do print de referência: notas, selo "Preferido dos hóspedes", datas, camas e banheiros.
- Busca, filtros e paginação.
- Reordenar fotos ou escolher outra capa.
- Reconhecer a mesma pessoa quando ela troca de e-mail e de navegador (RN37 e RN38).
- Mudar a tela inicial (`/`), que continua mostrando a situação dos serviços.
- Publicar na internet. O sistema continua rodando só na máquina local.

## Conceitos
| Termo | O que é |
|---|---|
| Proprietário | Dono de imóveis, único tipo de usuário com login |
| Visitante | Quem usa a aplicação sem login |
| Listagem pública | Imóveis ativos de todos os proprietários. Imóvel ativo é imóvel anunciado |
| Meus imóveis | Área do proprietário logado, só com os imóveis dele |
| Interesse | Dados que o visitante envia pelo botão "Alugar" de um imóvel |
| Candidato | Pessoa que enviou um interesse |

## Dados

### Proprietário
Nome, e-mail (único, sem diferenciar maiúsculas) e senha.

### Fotos do imóvel
| Item | Regra |
|---|---|
| Quantidade | De 1 a 10 por imóvel |
| Formato | JPEG, PNG ou WebP, conferido pelo conteúdo do arquivo e não pela extensão |
| Tamanho | Até 5 MB por foto |

### Interesse
| Campo | Obrigatório | Regra |
|---|---|---|
| Nome | sim | Até 120 caracteres |
| Telefone | sim | DDD e número, com 10 ou 11 dígitos, aceito com ou sem parênteses, espaço e hífen |
| E-mail | sim | Formato de e-mail válido, até 254 caracteres |
| Mensagem | não | Até 1000 caracteres |

Campo de texto obrigatório preenchido só com espaços conta como vazio.

## O que muda na spec 001
| Na 001 | Passa a ser |
|---|---|
| Um único dono, sem login | Vários proprietários, cada um com seus imóveis (RN01 a RN08) |
| RN01 e RN02: cadastro só com dados | O cadastro também exige foto (RN10) |
| RN04: recusa de endereço repetido, que avisa se o existente está inativo | Continua valendo entre todos os imóveis, mas o aviso de inativo só aparece se o imóvel for do próprio dono (RN09) |
| RN07: listagem em tabela | Cartões com foto (RN16 e RN17) |
| RN08 a RN12: ver inativos, editar, inativar e reativar | Mesmas regras, só para o dono do imóvel, em "Meus imóveis" (RN21) |

As demais regras da 001 não mudam, inclusive a de nunca apagar imóvel.

## Regras de negócio

### Acesso do proprietário
- **RN01 - QUANDO** o proprietário informa e-mail e senha corretos **ENTÃO** entra no sistema e vai para "Meus imóveis".
- **RN02 - SE** o e-mail não existir ou a senha estiver errada **ENTÃO** o sistema recusa com a mesma mensagem nos dois casos.
- **RN03 - ENQUANTO** não houver proprietário logado **ENTÃO** "Cadastrar imóvel", "Meus imóveis" e as ações de editar, inativar e reativar não aparecem, e abrir o endereço de uma dessas telas leva ao login.
- **RN04 - SE** a API receber sem login válido um pedido de cadastro, edição, inativação, reativação, alteração de fotos ou consulta de candidatos **ENTÃO** ela recusa e nada é gravado.
- **RN05 - QUANDO** o proprietário cadastra um imóvel **ENTÃO** o imóvel pertence a ele. Todo imóvel tem exatamente um proprietário.
- **RN06 - SE** um proprietário tentar alterar o imóvel de outro, ou consultar os candidatos dele, **ENTÃO** o sistema recusa e nada muda.
- **RN07 - QUANDO** o proprietário sai, ou passam 8 horas desde o login, **ENTÃO** precisa entrar de novo. Recarregar a página não encerra a sessão.
- **RN08 -** A senha **NUNCA** é gravada em texto legível, devolvida pela API ou escrita em log.
- **RN09 - SE** o endereço informado já for de um imóvel de outro proprietário **ENTÃO** o sistema recusa e informa só que o endereço já está cadastrado, sem dizer se está ativo ou inativo.

### Fotos
- **RN10 - SE** o proprietário tentar cadastrar um imóvel sem foto **ENTÃO** nada é gravado e ele vê que falta ao menos uma.
- **RN11 - SE** alguma foto não cumprir a tabela de fotos **ENTÃO** nada é gravado, ele vê qual arquivo foi recusado e por quê, e o que já preencheu não se perde.
- **RN12 - QUANDO** as fotos são gravadas **ENTÃO** mantêm a ordem de envio, e a primeira é a capa.
- **RN13 - QUANDO** o proprietário edita um imóvel ativo **ENTÃO** pode incluir e remover fotos. Se a edição deixaria sem nenhuma um imóvel que tinha fotos, o sistema recusa.
- **RN14 - ENQUANTO** um imóvel cadastrado antes desta feature não tiver foto **ENTÃO** aparece com uma imagem padrão e pode ser editado sem enviar foto. A imagem padrão some quando ele ganha a primeira foto.
- **RN15 - QUANDO** a aplicação é reiniciada **ENTÃO** as fotos continuam disponíveis. Nenhum serviço pago ou de nuvem é usado.

### Listagem e tela do imóvel
- **RN16 - QUANDO** qualquer pessoa abre a listagem pública **ENTÃO** vê os imóveis ativos de todos os proprietários, do mais recente para o mais antigo, em cartões com capa, tipo, bairro, cidade/UF, quartos, área e valor por mês. Quartos e área não informados são omitidos.
- **RN17 - QUANDO** a tela tem 1280 px de largura ou mais **ENTÃO** os cartões ficam em 4 colunas. Em telas menores há menos colunas, sem rolagem horizontal.
- **RN18 - QUANDO** alguém clica na foto de um cartão **ENTÃO** abre a tela do imóvel, com a galeria de todas as fotos, as informações do cartão, a descrição e o botão "Alugar", salvo nos casos da RN36 e da RN38.
- **RN19 - SE** o imóvel aberto estiver inativo ou não existir **ENTÃO** a tela informa que ele não está disponível e oferece voltar para a listagem.
- **RN20 -** Logradouro, número, complemento e CEP **NUNCA** são mostrados ao visitante, nem devolvidos a ele pela API. Só o dono do imóvel os vê.
- **RN21 - QUANDO** o proprietário abre "Meus imóveis" **ENTÃO** vê só os seus, nos mesmos cartões, com o endereço completo, a escolha entre ativos e inativos, as ações da 001 e o acesso aos candidatos.

### Interesse em alugar
- **RN22 - QUANDO** o visitante clica em "Alugar" **ENTÃO** abre o formulário de interesse, sem exigir login.
- **RN23 - QUANDO** ele envia o formulário com dados válidos **ENTÃO** o interesse é gravado para aquele imóvel, com data e hora, e a tela confirma que o proprietário recebeu os dados.
- **RN24 - SE** algum campo não cumprir a tabela de interesse **ENTÃO** nada é gravado e ele vê qual campo corrigir e por quê.
- **RN25 - SE** o imóvel estiver inativo no momento do envio **ENTÃO** o sistema recusa e informa que ele não está mais disponível.
- **RN26 - QUANDO** o proprietário abre os candidatos de um imóvel seu, ativo ou inativo, **ENTÃO** vê nome, telefone, e-mail, mensagem e data de cada um, do mais recente para o mais antigo.
- **RN27 -** Um interesse **NUNCA** é apagado, e os dados do candidato só são devolvidos ao dono do imóvel.

- **RN36 - QUANDO** o proprietário logado abre a tela de um imóvel seu **ENTÃO** vê que o imóvel é dele e o acesso aos candidatos, no lugar do botão "Alugar". A API também recusa o interesse dele no próprio imóvel.
- **RN37 - SE** já houver interesse com o mesmo e-mail no mesmo imóvel, sem diferenciar maiúsculas, **ENTÃO** o sistema recusa, informa que a requisição já foi feita e nada é gravado. Em outro imóvel, o mesmo e-mail vale.
- **RN38 - QUANDO** alguém volta à tela de um imóvel para o qual já enviou interesse pelo mesmo navegador **ENTÃO** o botão "Alugar" aparece bloqueado, com a dica "Requisição já feita".

### UF e cidade
- **RN28 - ENQUANTO** a UF não estiver escolhida **ENTÃO** o campo Cidade, que passa a vir depois dela, fica desabilitado.
- **RN29 - QUANDO** o proprietário escolhe a UF **ENTÃO** o campo Cidade lista os municípios dela em ordem alfabética, filtra conforme ele digita, ignorando acentos e maiúsculas, e só aceita um nome da lista.
- **RN30 - QUANDO** ele troca a UF **ENTÃO** a cidade escolhida é limpa.
- **RN31 - SE** a lista de cidades não puder ser carregada **ENTÃO** a tela avisa e o campo aceita texto livre, para não impedir o cadastro.
- **RN32 - QUANDO** ele edita um imóvel cuja cidade gravada não está na lista **ENTÃO** ela é mantida até que ele troque a cidade ou a UF.

### Dados de exemplo
- **RN33 - QUANDO** a aplicação sobe e o Pancho não existe **ENTÃO** são criados o proprietário Pancho e 5 imóveis ativos dele, com tipos, endereços e valores variados e ao menos 2 fotos cada.
- **RN34 - QUANDO** a aplicação sobe de novo **ENTÃO** nada é duplicado e nenhuma alteração feita nesses dados é desfeita.
- **RN35 - QUANDO** esta feature é aplicada em um banco que já tem imóveis **ENTÃO** eles passam a pertencer ao Pancho, sem perder dados.

## Critérios de aceite

### Acesso do proprietário
- **CA01 (RN01, RN03): login válido**
  - **Dado** o Pancho cadastrado e ninguém logado
  - **Quando** ele entra com e-mail e senha corretos
  - **Então** vai para "Meus imóveis" e passa a ver o botão "Cadastrar imóvel"
- **CA02 (RN02): login inválido**
  - **Dado** ninguém logado
  - **Quando** alguém tenta entrar com um e-mail inexistente e depois com o e-mail do Pancho e a senha errada
  - **Então** as duas tentativas são recusadas com a mesma mensagem
- **CA03 (RN03): visitante sem as ações do dono**
  - **Dado** ninguém logado
  - **Quando** o visitante abre a listagem e depois digita o endereço da tela de cadastro
  - **Então** não vê "Cadastrar imóvel" na listagem e é levado ao login no segundo caso
- **CA04 (RN04): barreira na API**
  - **Dado** ninguém logado
  - **Quando** a API recebe cadastro, edição, inativação, reativação, alteração de fotos e consulta de candidatos
  - **Então** recusa todos e nada é gravado
- **CA05 (RN05, RN06): imóvel de outro proprietário**
  - **Dado** os proprietários A e B e um imóvel cadastrado por A
  - **Quando** B, logado, pede pela API para editar, inativar e ver os candidatos desse imóvel
  - **Então** os três pedidos são recusados e o imóvel continua como estava
- **CA06 (RN07): fim da sessão**
  - **Dado** o proprietário logado
  - **Quando** ele recarrega a página e depois clica em "Sair"
  - **Então** continua logado após recarregar e, após sair, "Meus imóveis" pede login
- **CA07 (RN07): sessão vencida**
  - **Dado** um login feito há mais de 8 horas
  - **Quando** a API recebe um cadastro com ele
  - **Então** recusa, e a tela leva ao login
- **CA08 (RN08): senha protegida**
  - **Dado** o Pancho cadastrado
  - **Quando** se consulta o registro dele no banco e o contrato da API (`api/schema.gql`)
  - **Então** a senha não está legível no banco e não existe em nenhum tipo de resposta
- **CA09 (RN09): endereço repetido entre proprietários**
  - **Dado** um imóvel inativo do proprietário A
  - **Quando** B cadastra outro no mesmo endereço
  - **Então** o sistema recusa e a mensagem não diz que o existente está inativo

### Fotos
- **CA10 (RN10): cadastro sem foto**
  - **Dado** todos os campos válidos e nenhuma foto
  - **Quando** o cadastro é enviado, pela tela e direto para a API
  - **Então** é recusado nos dois casos, com o motivo, e nada é gravado
- **CA11 (RN11): arquivo inválido**
  - **Dado** uma foto válida e um arquivo de texto renomeado para `.jpg`
  - **Quando** o proprietário tenta salvar
  - **Então** vê qual arquivo foi recusado e por quê, os campos continuam preenchidos e nada é gravado
- **CA12 (RN11): limites**
  - **Dado** um cadastro com 11 fotos e outro com uma foto maior que 5 MB
  - **Quando** a API recebe cada um
  - **Então** recusa os dois, informando o limite
- **CA13 (RN12, RN18): ordem e capa**
  - **Dado** um cadastro com as fotos A, B e C, nessa ordem
  - **Quando** ele é salvo
  - **Então** o cartão mostra A, e a galeria mostra A, B e C nessa ordem
- **CA14 (RN13): remover fotos**
  - **Dado** um imóvel com as fotos A e B
  - **Quando** o proprietário remove A e salva, e depois tenta remover B sem incluir outra
  - **Então** B vira a capa, e a segunda alteração é recusada
- **CA15 (RN14, RN35): imóvel anterior a esta feature**
  - **Dado** um imóvel cadastrado antes, sem foto
  - **Quando** a feature é aplicada e o Pancho altera só o valor do aluguel
  - **Então** o imóvel é dele, aparece com a imagem padrão e a alteração é gravada
- **CA16 (RN15): reinício**
  - **Dado** um imóvel com fotos
  - **Quando** os containers são recriados com `docker compose down` e `docker compose up -d`
  - **Então** as fotos continuam aparecendo

### Listagem e tela do imóvel
- **CA17 (RN16): listagem pública**
  - **Dado** imóveis ativos de dois proprietários e um inativo
  - **Quando** o visitante abre a listagem
  - **Então** vê os ativos dos dois, do mais recente para o mais antigo, e não vê o inativo
- **CA18 (RN17): colunas**
  - **Dado** 5 imóveis ativos
  - **Quando** a listagem é aberta com 1280 px e com 375 px de largura
  - **Então** mostra 4 cartões na primeira linha com 1280 px, e com 375 px não há rolagem horizontal
- **CA19 (RN18): tela do imóvel**
  - **Dado** um imóvel ativo com 3 fotos
  - **Quando** o visitante clica na foto do cartão
  - **Então** vê as 3 fotos na galeria, as informações do imóvel e o botão "Alugar"
- **CA20 (RN19): imóvel indisponível**
  - **Dado** o link de um imóvel que foi inativado
  - **Quando** o visitante o abre
  - **Então** vê que o imóvel não está disponível e o caminho para a listagem
- **CA21 (RN20): endereço reservado**
  - **Dado** um imóvel ativo
  - **Quando** um visitante pede logradouro, número, complemento e CEP direto para a API
  - **Então** não recebe esses dados
- **CA22 (RN21): Meus imóveis**
  - **Dado** imóveis de dois proprietários
  - **Quando** um deles abre "Meus imóveis"
  - **Então** vê só os seus, com o endereço completo, e consegue alternar entre ativos e inativos

### Interesse em alugar
- **CA23 (RN22, RN23, RN26): interesse enviado**
  - **Dado** um visitante sem login na tela de um imóvel do Pancho
  - **Quando** ele clica em "Alugar", preenche nome, telefone e e-mail, deixa a mensagem vazia e envia
  - **Então** vê a confirmação, e o Pancho encontra os dados dele no topo dos candidatos desse imóvel
- **CA24 (RN24): dados inválidos**
  - **Dado** um interesse com nome só de espaços e telefone com 8 dígitos
  - **Quando** ele é enviado, pela tela e direto para a API
  - **Então** os dois campos mostram o motivo e nada é gravado
- **CA25 (RN25): imóvel inativado durante o preenchimento**
  - **Dado** o formulário de interesse aberto
  - **Quando** o proprietário inativa o imóvel e o visitante envia
  - **Então** o envio é recusado com o aviso de que o imóvel não está mais disponível
- **CA26 (RN26, RN27): interesse preservado**
  - **Dado** um imóvel com um candidato
  - **Quando** o proprietário inativa o imóvel e abre os candidatos dele
  - **Então** o candidato continua lá, e a API não tem operação que apague interesse

- **CA33 (RN36): dono do próprio imóvel**
  - **Dado** o Pancho logado e um imóvel ativo dele
  - **Quando** ele abre a tela do imóvel e, depois, manda um interesse direto para a API
  - **Então** a tela não oferece "Alugar" e leva aos candidatos, e a API recusa o envio
- **CA34 (RN37): e-mail repetido**
  - **Dado** um interesse de `rita@example.com` em um imóvel
  - **Quando** chega outro de `RITA@example.com` para o mesmo imóvel, e um terceiro para outro imóvel
  - **Então** o segundo é recusado com o motivo, e o terceiro é gravado
- **CA35 (RN38): botão bloqueado na volta**
  - **Dado** um visitante que acabou de enviar interesse
  - **Quando** ele recarrega a página e passa o mouse ou o foco do teclado pelo botão "Alugar"
  - **Então** o botão está bloqueado e mostra "Requisição já feita"

### UF e cidade
- **CA27 (RN28, RN29): cidades da UF**
  - **Dado** o formulário de cadastro, com UF antes de Cidade e Cidade desabilitada
  - **Quando** o proprietário escolhe RJ e digita "nova igu"
  - **Então** a lista oferece "Nova Iguaçu"
- **CA28 (RN29): cidade fora da lista**
  - **Dado** a UF RJ escolhida e a lista carregada
  - **Quando** ele digita "Belo Horizonte" e tenta salvar
  - **Então** o campo Cidade pede uma cidade da lista e nada é gravado
- **CA29 (RN30): troca de UF**
  - **Dado** RJ e "Nova Iguaçu" escolhidos
  - **Quando** ele troca a UF para MG
  - **Então** a cidade fica vazia e a lista passa a ter as cidades de MG
- **CA30 (RN31): serviço de cidades fora do ar**
  - **Dado** que o serviço de cidades não responde
  - **Quando** ele escolhe a UF
  - **Então** vê um aviso, digita a cidade e consegue salvar
- **CA31 (RN32): cidade antiga fora da lista**
  - **Dado** um imóvel gravado com a cidade "Nova Iguacu", sem cedilha
  - **Quando** o proprietário altera só o valor do aluguel
  - **Então** a alteração é gravada e a cidade continua como estava

### Dados de exemplo
- **CA32 (RN33, RN34): carga inicial**
  - **Dado** um banco vazio
  - **Quando** a aplicação sobe, o Pancho altera o valor de um imóvel e a aplicação sobe de novo
  - **Então** existem um único Pancho e 5 imóveis, com o valor alterado mantido

## Análises pedidas

### Onde guardar as fotos
| Opção | A favor | Contra |
|---|---|---|
| **Pasta local, com o caminho no banco** | Simples e sem custo. O navegador recebe um arquivo comum. Trocar por nuvem depois muda só a parte que grava e lê | O backup do banco não inclui as fotos |
| Dentro do Postgres | Um backup só | O banco cresce rápido, e cada foto exibida passa por ele |
| MinIO, que imita o S3 em um container | É o mais parecido com a nuvem | Mais um serviço para subir e configurar, sem ganho no uso local |

**Recomendação:** pasta local, fora do git. O upload não exige biblioteca nova, porque o NestJS já traz o `multer`.

### Cidades por UF
**Recomendação:** fazer agora, porque o custo é baixo. A API de localidades do IBGE é gratuita, não pede chave e
aceita chamada direta do navegador. Em teste em 24/12/2026, respondeu em menos de 0,1 s para RJ (92 cidades) e
MG (853).

Limite: a regra de escolher uma cidade da lista vale só na tela. A API continua aceitando qualquer texto de até
80 caracteres, como na 001, para o cadastro não depender de um serviço externo.

## Restrições do projeto
- A senha do Pancho vem do `.env`, com valor fictício no `.env.example`, porque segredo não vai para o git.
- Os dados de exemplo não entram no banco de testes.
- Nenhuma invariante da skill `aluguel` muda.

## Decisões confirmadas
Nenhuma pergunta em aberto. As sete propostas foram aceitas pelo dono do projeto em 24/12/2026.

- [x] **P1 - Outros proprietários podem criar a própria conta?** Não nesta feature. Por enquanto, só o Pancho consegue entrar.
- [x] **P2 - Quais dados pedir ao candidato?** Nome, telefone e e-mail obrigatórios, e mensagem opcional.
- [x] **P3 - O visitante vê o endereço completo?** Não, só bairro, cidade e UF (RN20). O proprietário passa o endereço quando entrar em contato.
- [x] **P4 - A listagem pública e a área do proprietário são telas separadas?** Sim. A pública é igual para todos, e "Meus imóveis" concentra editar, inativar, reativar e candidatos.
- [x] **P5 - O que fazer com o imóvel que já está no banco?** Passa para o Pancho, com a imagem padrão, além dos 5 de exemplo. Nesta máquina ele fica com 6; em um banco novo, com 5.
- [x] **P6 - Que fotos os 5 imóveis de exemplo usam?** Fotos de licença livre, em tamanho reduzido, guardadas no repositório.
- [x] **P7 - Os limites estão bons?** Sim: 10 fotos por imóvel, 5 MB por foto, JPEG, PNG ou WebP, e sessão de 8 horas.

## Ajustes depois do primeiro uso
Pedidos pelo dono do projeto em 24/12/2026: RN36 a RN38 e CA33 a CA35.

O visitante não tem login, então "a mesma pessoa" é reconhecida de duas formas: pelo e-mail, na API, e pelo
navegador, na tela. O navegador guarda só o id do imóvel, nenhum dado da pessoa. Limites:
- Em outro navegador, o botão aparece liberado, e a recusa vem no envio, pelo e-mail.
- Duas pessoas que usam o mesmo navegador não conseguem pedir o mesmo imóvel por ele.
- Quem tentar enviar com o e-mail de outra pessoa descobre se ela já pediu aquele imóvel.
