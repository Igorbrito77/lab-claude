# Spec 006: Cadastro e perfil do proprietário

Status: aprovada

> Alterada em parte pela [spec 009](../009-chat/spec.md): a mesma conta serve a quem quer alugar, o que aqui estava fora
> do escopo, e o cadastro pedido por uma conversa volta a ela, e não a "Meu perfil" (RN02).

## Motivação
Hoje só o Pancho anuncia: não há como criar outra conta. E quem procura imóvel não sabe de quem é o anúncio que está
vendo. Esta feature deixa qualquer pessoa criar uma conta de proprietário e mostra, na tela de cada imóvel, quem o
anuncia.

## Escopo
1. Cadastro de proprietário, a partir do cabeçalho e da tela de login.
2. Tela "Meu perfil", para alterar os dados que o visitante vê.
3. Seção "Proprietário" na tela do imóvel.

## Fora do escopo
- Recuperar ou trocar a senha, trocar o e-mail e excluir a conta.
- Confirmar o e-mail: o sistema não envia mensagens.
- Conta para quem quer alugar. O interesse continua sendo enviado sem login.
- Página do proprietário com todos os imóveis dele, e o nome dele nos cartões das listagens.
- Do print de referência: nota de avaliação, idiomas falados e "Proximidades da acomodação".
- Limite de tentativas e proteção contra cadastro automático. O sistema continua rodando só na máquina local.

## Conceitos
| Termo | O que é |
|---|---|
| Perfil | Dados do proprietário que ele mesmo altera em "Meu perfil" |
| Seção do proprietário | Parte da tela do imóvel que mostra o perfil a qualquer pessoa |

O nome usado nas telas é **"Proprietário"**, e não "Anfitrião". É o termo que o sistema já usa, e "anfitrião" sugere
hospedagem de curta duração, enquanto aqui o aluguel é por mês.

## Dados
| Campo | Onde é informado | Obrigatório | Regra | Quem vê |
|---|---|---|---|---|
| Nome | Cadastro e perfil | sim | Até 120 caracteres | Qualquer pessoa |
| E-mail | Cadastro | sim | Formato válido, até 254 caracteres, único sem diferenciar maiúsculas | Só o dono |
| Senha | Cadastro | sim | De 8 a 200 caracteres (P3) | Ninguém |
| Telefone | Cadastro e perfil | não (P1) | DDD e número, com 10 ou 11 dígitos, aceito com ou sem parênteses, espaço e hífen | Qualquer pessoa |
| Apresentação | Perfil (P2) | não | Até 1000 caracteres | Qualquer pessoa |
| Foto | Perfil (P2) | não | Uma, em JPEG, PNG ou WebP, com até 5 MB, conferida pelo conteúdo do arquivo | Qualquer pessoa |

Campo de texto obrigatório preenchido só com espaços conta como vazio. Na senha, os espaços fazem parte dela.

## Regras de negócio

### Cadastro
- **RN01 - ENQUANTO** não houver proprietário logado **ENTÃO** o cabeçalho mostra "Cadastre-se" ao lado de "Entrar", em qualquer largura de tela. A tela de login também leva ao cadastro, e a de cadastro leva ao login.
- **RN02 - QUANDO** o visitante envia o cadastro com dados válidos **ENTÃO** a conta é criada, ele já fica logado e vai para "Meu perfil", que confirma a criação e oferece cadastrar o primeiro imóvel (P2).
- **RN03 - SE** algum campo não cumprir a tabela de dados, ou a confirmação for diferente da senha, **ENTÃO** nada é gravado, cada campo mostra o motivo e o que foi digitado não se perde. A API aplica as mesmas regras, menos a confirmação, que só existe na tela.
- **RN04 - SE** já houver conta com o mesmo e-mail **ENTÃO** o sistema recusa, avisa no campo e oferece entrar. A conta existente não muda, nem quando dois cadastros iguais chegam ao mesmo tempo.
- **RN05 - QUANDO** um proprietário logado abre a tela de cadastro **ENTÃO** é levado a "Meus imóveis".
- **RN06 - QUANDO** a conta é criada **ENTÃO** começa sem imóveis e segue as mesmas regras de acesso que valem para o Pancho (RN01 a RN09 da 002).
- **RN07 - QUANDO** a pessoa preenche o cadastro ou o perfil **ENTÃO** a tela avisa, antes do envio, quais dados ficam visíveis para qualquer pessoa.

### Meu perfil
- **RN08 - ENQUANTO** houver proprietário logado **ENTÃO** o cabeçalho leva a "Meu perfil", em qualquer largura de tela. Sem login, abrir essa tela leva ao login, e a API recusa a consulta e a alteração do perfil.
- **RN09 - QUANDO** ele abre "Meu perfil" **ENTÃO** vê os dados atuais e pode alterar nome, telefone, apresentação e foto. O e-mail aparece, mas não pode ser alterado.
- **RN10 - QUANDO** ele salva dados válidos **ENTÃO** a mudança vale na hora, no cabeçalho e em todos os imóveis dele. Dados inválidos seguem a RN03.
- **RN11 - QUANDO** ele troca ou remove a foto **ENTÃO** a anterior deixa de aparecer. **SE** o arquivo não cumprir a tabela, a tela diz o motivo e a foto anterior continua.
- **RN12 -** A foto em uso em um perfil **NUNCA** é apagada pela limpeza automática, que hoje remove as fotos sem imóvel depois de 24 horas.
- **RN13 -** Um proprietário **NUNCA** altera o perfil de outro nem usa uma foto enviada por outro.

### Seção do proprietário
- **RN14 - QUANDO** qualquer pessoa abre a tela de um imóvel ativo **ENTÃO** vê, no fim dela, a seção "Proprietário" com nome, foto, apresentação, telefone, desde quando ele anuncia e quantos imóveis ativos tem. O dono vê a mesma seção.
- **RN15 - SE** ele não tiver foto **ENTÃO** o lugar dela mostra a inicial do nome. Telefone e apresentação não informados são omitidos, sem rótulo vazio.
- **RN16 -** "Anuncia desde" é o mês e o ano do primeiro imóvel que ele cadastrou, mesmo que esteja inativo hoje. A quantidade conta só os ativos, incluindo o que está aberto.
- **RN17 - QUANDO** a apresentação é exibida **ENTÃO** mantém as quebras de linha, e qualquer código digitado nela aparece como texto comum.
- **RN18 -** O e-mail do proprietário **NUNCA** é devolvido a outra pessoa. Os demais dados só podem ser consultados a partir de um imóvel ativo: a API não oferece lista nem busca de proprietários.
- **RN19 - QUANDO** a tela tem 768 px de largura ou mais **ENTÃO** a foto fica à esquerda do texto. Em telas menores fica acima dele, sem rolagem horizontal.

## Critérios de aceite

### Cadastro
- **CA01 (RN01): caminhos até o cadastro**
  - **Dado** ninguém logado
  - **Quando** o visitante abre a listagem com 1280 px e com 375 px de largura, e depois a tela de login
  - **Então** vê "Cadastre-se" ao lado de "Entrar" nas duas larguras, e a tela de login também leva ao cadastro
- **CA02 (RN02, RN06): conta nova**
  - **Dado** ninguém logado
  - **Quando** a Rita se cadastra com nome, e-mail, telefone e senha válidos, cadastra um imóvel, sai e entra de novo
  - **Então** vai para "Meu perfil" já logada, "Meus imóveis" começa vazio e depois mostra só o imóvel dela, e o segundo login funciona
- **CA03 (RN03): dados inválidos**
  - **Dado** um cadastro com nome só de espaços, e-mail sem domínio, telefone com 8 dígitos e senha com 7 caracteres
  - **Quando** ele é enviado, pela tela e direto para a API
  - **Então** os quatro campos mostram o motivo nos dois casos, e nenhuma conta é criada
- **CA04 (RN03): confirmação diferente**
  - **Dado** os campos válidos e a confirmação diferente da senha
  - **Quando** a pessoa envia
  - **Então** a confirmação mostra o motivo, nada é gravado e os outros campos continuam preenchidos
- **CA05 (RN04): e-mail já usado**
  - **Dado** a conta `pancho@example.com`
  - **Quando** alguém se cadastra com `PANCHO@example.com` e outra senha
  - **Então** é recusado com o aviso no campo e o caminho para entrar, e o Pancho continua entrando com a senha dele
- **CA06 (RN04): envios simultâneos**
  - **Dado** nenhum cadastro com `rita@example.com`
  - **Quando** a API recebe dois cadastros iguais ao mesmo tempo
  - **Então** só uma conta existe, e o outro pedido recebe o aviso de e-mail já usado
- **CA07 (RN05): já logado**
  - **Dado** o Pancho logado
  - **Quando** ele digita o endereço da tela de cadastro
  - **Então** vai para "Meus imóveis"
- **CA08 (RN07): aviso de dados públicos**
  - **Dado** as telas de cadastro e de perfil
  - **Quando** a pessoa as abre
  - **Então** as duas dizem o que fica visível para qualquer pessoa, e o cadastro diz que o e-mail não fica

### Meu perfil
- **CA09 (RN08, RN13): acesso**
  - **Dado** ninguém logado, e depois a Rita logada
  - **Quando** alguém abre "Meu perfil", a API recebe direto uma alteração sem login, e a Rita tenta usar no perfil uma foto enviada pelo Pancho
  - **Então** o primeiro caso leva ao login, e os outros dois são recusados sem gravar nada
- **CA10 (RN09, RN10): alteração**
  - **Dado** o Pancho logado, com um imóvel ativo
  - **Quando** ele muda o nome, informa telefone e apresentação e salva
  - **Então** o cabeçalho e a tela do imóvel mostram os dados novos sem ele precisar entrar de novo, e o e-mail não era editável
- **CA11 (RN11): foto**
  - **Dado** um perfil com foto
  - **Quando** ele tenta enviar um texto renomeado para `.jpg`, depois envia um PNG válido e, por fim, remove a foto
  - **Então** vê o motivo da recusa com a foto antiga mantida, depois a nova e, no fim, a inicial do nome
- **CA12 (RN12): foto preservada**
  - **Dado** uma foto em uso em um perfil há mais de 24 horas, e outra sem uso há mais de 24 horas
  - **Quando** alguém envia uma foto nova, o que dispara a limpeza
  - **Então** a do perfil continua abrindo, e a sem uso é apagada

### Seção do proprietário
- **CA13 (RN14, RN16): seção completa**
  - **Dado** um proprietário com perfil completo, um imóvel inativo cadastrado em novembro de 2026 e dois ativos cadastrados em dezembro
  - **Quando** um visitante abre um dos ativos
  - **Então** vê nome, foto, apresentação, telefone como "(31) 99999-0000", "Anuncia desde novembro de 2026" e "2 imóveis anunciados"
- **CA14 (RN15): perfil só com o nome**
  - **Dado** o Pancho sem telefone, foto nem apresentação
  - **Quando** um visitante abre um imóvel dele
  - **Então** vê a inicial, o nome, desde quando anuncia e a quantidade, sem espaço nem rótulo para o que falta
- **CA15 (RN17): texto da apresentação**
  - **Dado** uma apresentação com dois parágrafos e o trecho `<b>oi</b>`
  - **Quando** um visitante abre o imóvel
  - **Então** vê os dois parágrafos separados e o trecho escrito como foi digitado, sem negrito
- **CA16 (RN18): dados reservados**
  - **Dado** um imóvel ativo da Rita e um proprietário que só tem imóvel inativo
  - **Quando** um visitante pede à API o e-mail da Rita pelo anúncio e os dados do segundo proprietário
  - **Então** não recebe nenhum dos dois, e o `api/schema.gql` não tem consulta pública de proprietário
- **CA17 (RN19): larguras**
  - **Dado** um imóvel de um proprietário com perfil completo
  - **Quando** a tela é aberta com 1280 px e com 375 px de largura
  - **Então** a foto fica à esquerda do texto no primeiro caso e acima no segundo, sem rolagem horizontal

## O que muda nas specs anteriores
| Na 002 | Passa a ser |
|---|---|
| "Criação de conta" fora do escopo, e P1: só o Pancho entra | Qualquer pessoa cria a própria conta (RN01 a RN06). Recuperar e trocar a senha continuam fora |
| Proprietário tem nome, e-mail e senha | Ganha telefone, apresentação e foto |
| RN04: operações que exigem login | Inclui consultar e alterar o próprio perfil (RN08) |
| RN18: conteúdo da tela do imóvel | Ganha a seção do proprietário (RN14) |

## Restrições do projeto
- Nenhuma invariante da skill `aluguel` muda. A senha continua protegida pela RN08 da 002.
- Mudança de banco por migration. O Pancho e os imóveis dele são mantidos, com os campos novos vazios.
- "Anuncia desde" sai da data dos imóveis, que já é gravada. Não é preciso guardar a data de criação da conta.

## Limites aceitos
- **Quem esquecer a senha perde o acesso à conta.** Com um proprietário só, a senha estava no `.env`; agora cada um tem a sua, e não há como recuperar sem envio de e-mail. Se acontecer, o conserto é direto no banco.
- Dá para criar conta com o e-mail de outra pessoa, porque ele não é confirmado.
- O aviso de e-mail já usado (RN04) revela que existe conta com aquele e-mail. O login continua sem revelar (RN02 da 002). Sem envio de e-mail, não há como avisar de outro jeito.
- O telefone público pode ser copiado por qualquer pessoa ou programa que abra os anúncios.

## Decisões confirmadas
Nenhuma pergunta em aberto. Respondidas pelo dono do projeto em 25/12/2026.

- [x] **P1 - O telefone é obrigatório no cadastro?** Não. Ele fica visível para qualquer pessoa, então quem não quiser expor o número pode deixar vazio. O contato pelo "Alugar" continua funcionando.
- [x] **P2 - Foto e apresentação entram já no cadastro?** Não, só em "Meu perfil", para onde a pessoa vai logo depois de criar a conta. O cadastro fica curto, e o envio de arquivos continua exigindo login.
- [x] **P3 - Qual a regra da senha?** Ao menos 8 caracteres, sem exigir maiúscula, número ou símbolo.
- [x] **P4 - O que o visitante vê além do nome?** Apresentação, foto, telefone, desde quando anuncia e quantos imóveis tem.
- [x] **P5 - O proprietário altera os dados depois do cadastro?** Sim, em "Meu perfil". E-mail e senha ficam para outra feature.
- [x] **P6 - "Anfitrião" ou "Proprietário"?** Escolha deixada em aberto por ele. Ficou "Proprietário", pelo motivo em Conceitos.
