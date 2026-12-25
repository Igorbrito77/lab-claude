# Spec 001: Cadastro de imóveis

Status: aprovada

> Alterada em parte pela [spec 002](../002-anuncio-imoveis/spec.md): login de proprietário, foto obrigatória,
> listagem em cartões e aviso de endereço repetido. Veja lá a seção "O que muda na spec 001".
> O preenchimento pelo CEP, fora do escopo aqui, entrou na [spec 004](../004-localizacao-imoveis/spec.md).

## Motivação
O dono dos imóveis precisa de um lugar único para registrar o que tem para alugar, com endereço e valor
corretos. Este cadastro é a base das próximas features: todo contrato vai apontar para um imóvel daqui.

## Escopo
Um único dono, sem login. Ele pode cadastrar, listar, editar, inativar e reativar imóveis.

## Fora do escopo
- Login e controle de acesso. Enquanto não existirem, o sistema roda só na máquina local.
- Cadastro de proprietário.
- Busca, filtros por característica e paginação.
- Valores de condomínio e IPTU.
- Preenchimento automático do endereço pelo CEP.
- Fotos e documentos.
- Mostrar se o imóvel está alugado ou livre. Isso virá do contrato, não de um campo do imóvel.
- Impedir a inativação de imóvel com contrato vigente. Entra na feature de contrato.

## Dados do imóvel
| Campo | Obrigatório | Regra |
|---|---|---|
| Tipo | sim | Casa, apartamento, sala comercial ou terreno |
| CEP | sim | 8 dígitos, aceito com ou sem hífen |
| Logradouro | sim | Até 150 caracteres |
| Número | sim | Texto de até 10 caracteres, para aceitar "123A" e "S/N" |
| Complemento | não | Até 60 caracteres |
| Bairro | sim | Até 80 caracteres |
| Cidade | sim | Até 80 caracteres |
| UF | sim | Uma das 27 siglas válidas |
| Valor do aluguel | sim | Maior que zero, com até 2 casas decimais |
| Quartos | não | Número inteiro, zero ou mais |
| Área (m²) | não | Maior que zero, com até 2 casas decimais |
| Descrição | não | Até 1000 caracteres |

Campo de texto obrigatório preenchido só com espaços conta como vazio.

## Regras de negócio

### Cadastro
- **RN01 - QUANDO** o dono salva um imóvel com dados válidos **ENTÃO** o sistema grava o imóvel como ativo e ele aparece na listagem.
- **RN02 - SE** algum campo não cumprir a tabela acima **ENTÃO** nada é gravado e o dono vê qual campo corrigir e por quê.
- **RN03 - QUANDO** um valor de aluguel é gravado **ENTÃO** ele é mantido e exibido com exatidão nos centavos, no formato `R$ 1.234,56`.

### Endereço duplicado
- **RN04 - SE** já existir outro imóvel, ativo ou inativo, com o mesmo CEP, logradouro, número e complemento **ENTÃO** o sistema recusa a gravação e informa que o endereço já está cadastrado. Se o existente estiver inativo, a mensagem diz isso e orienta a reativá-lo.
- **RN05 - QUANDO** o sistema compara endereços **ENTÃO** ignora maiúsculas e minúsculas, acentos, espaços sobrando e o hífen do CEP. Complemento vazio é igual a complemento não informado.
- **RN06 - SE** duas gravações com o mesmo endereço chegarem ao mesmo tempo **ENTÃO** só uma é aceita e a outra recebe a recusa da RN04.

### Listagem
- **RN07 - QUANDO** o dono abre a listagem **ENTÃO** vê os imóveis ativos, do cadastro mais recente para o mais antigo, com tipo, endereço, quartos, área e valor.
- **RN08 - QUANDO** o dono escolhe ver os inativos **ENTÃO** a listagem mostra só os inativos.

### Edição
- **RN09 - QUANDO** o dono altera um imóvel ativo **ENTÃO** valem as mesmas validações do cadastro (RN02 a RN06), e o endereço do próprio imóvel não conta como duplicado.
- **RN10 - ENQUANTO** o imóvel estiver inativo **ENTÃO** ele não pode ser editado, só reativado.

### Inativação
- **RN11 - QUANDO** o dono pede para inativar um imóvel e confirma **ENTÃO** ele sai da listagem de ativos e mantém todos os dados.
- **RN12 - QUANDO** o dono reativa um imóvel **ENTÃO** ele volta para a listagem de ativos com os mesmos dados.
- **RN13 -** O sistema **NUNCA** apaga um imóvel, nem pela tela nem pela API.

## Critérios de aceite
- **CA01 (RN01, RN07): cadastro válido**
  - **Dado** que não há imóvel no endereço informado
  - **Quando** o dono preenche os campos obrigatórios e salva
  - **Então** o imóvel aparece no topo da listagem de ativos
- **CA02 (RN02): campo obrigatório vazio**
  - **Dado** o formulário com o logradouro preenchido só com espaços
  - **Quando** o dono tenta salvar
  - **Então** o campo logradouro mostra o motivo e nada é gravado
- **CA03 (RN02): validação garantida pela API**
  - **Dado** um cadastro enviado direto para a API com valor de aluguel zero
  - **Quando** a API recebe o pedido
  - **Então** ela recusa, aponta o campo do valor e nada é gravado
- **CA04 (RN03): centavos exatos**
  - **Dado** um imóvel cadastrado com aluguel de 1234,10
  - **Quando** o dono consulta a listagem
  - **Então** vê `R$ 1.234,10`
- **CA05 (RN04, RN05): endereço repetido com escrita diferente**
  - **Dado** um imóvel em "Rua São João", número 10, complemento "Apto 2", CEP 01000-000
  - **Quando** o dono cadastra "rua sao joao", número 10, complemento " APTO 2 ", CEP 01000000
  - **Então** o sistema recusa e informa que o endereço já está cadastrado
- **CA06 (RN04): repetido de um imóvel inativo**
  - **Dado** um imóvel inativo
  - **Quando** o dono cadastra outro no mesmo endereço
  - **Então** o sistema recusa, diz que o existente está inativo e orienta a reativá-lo
- **CA07 (RN04): complemento diferente**
  - **Dado** um imóvel com complemento "Apto 2"
  - **Quando** o dono cadastra outro no mesmo endereço com complemento "Apto 3"
  - **Então** o cadastro é aceito
- **CA08 (RN06): gravações simultâneas**
  - **Dado** dois pedidos de cadastro com o mesmo endereço
  - **Quando** os dois chegam à API ao mesmo tempo
  - **Então** existe um único imóvel gravado e o outro pedido foi recusado como duplicado
- **CA09 (RN09): edição sem mudar o endereço**
  - **Dado** um imóvel ativo
  - **Quando** o dono altera só o valor do aluguel
  - **Então** a alteração é gravada, sem aviso de duplicado
- **CA10 (RN09): edição para um endereço que já existe**
  - **Dado** os imóveis A e B
  - **Quando** o dono altera o endereço de A para o mesmo de B
  - **Então** o sistema recusa e A continua como estava
- **CA11 (RN08, RN11): inativação**
  - **Dado** um imóvel ativo
  - **Quando** o dono pede para inativar e confirma
  - **Então** ele sai da listagem de ativos e aparece na de inativos, com os mesmos dados
- **CA12 (RN11): desistência da inativação**
  - **Dado** o pedido de confirmação aberto
  - **Quando** o dono cancela
  - **Então** o imóvel continua ativo
- **CA13 (RN10): edição de inativo pela API**
  - **Dado** um imóvel inativo
  - **Quando** a API recebe uma alteração dele
  - **Então** ela recusa e informa que é preciso reativar antes
- **CA14 (RN12): reativação**
  - **Dado** um imóvel inativo
  - **Quando** o dono o reativa
  - **Então** ele volta para a listagem de ativos com os mesmos dados
- **CA15 (RN13): sem exclusão**
  - **Dado** o contrato da API (`api/schema.gql`)
  - **Quando** se procura uma operação que apague imóvel
  - **Então** ela não existe
- **CA16 (RN07): listagem vazia**
  - **Dado** que não há imóvel ativo
  - **Quando** o dono abre a listagem
  - **Então** vê uma mensagem de lista vazia e o caminho para cadastrar o primeiro

## Decisões confirmadas
Nenhuma pergunta em aberto. As três propostas foram aceitas pelo dono do projeto em 23/12/2026.

- [x] **P1 - O logradouro entra na comparação de duplicado?** Sim. Cidade pequena costuma ter um CEP único, então "Rua A, 10" e "Rua B, 10" teriam o mesmo CEP e número sendo imóveis diferentes. O custo é que "Rua São João" e "R. São João" passam como endereços distintos.
- [x] **P2 - Imóvel inativo pode ser editado?** Não, é preciso reativar antes (RN10).
- [x] **P3 - Os quatro tipos bastam?** Sim: casa, apartamento, sala comercial e terreno, em lista fixa. Incluir outro depois exige mudança no código.
