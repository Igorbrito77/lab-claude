# Spec 009: Conversa com o proprietário

Status: aprovada

## Motivação
Quem quer alugar consegue mandar um único recado, no formulário "Alugar". A resposta vem por fora, por WhatsApp,
telefone ou e-mail, e não há onde continuar o assunto nem consultar o que foi combinado. Esta feature cria uma conversa
dentro do sistema, por imóvel, entre a pessoa interessada e o proprietário.

## Escopo
1. Botão "Conversar com o proprietário" na tela do imóvel, para quem tem conta.
2. Tela "Conversas", com a lista, e a tela de cada conversa.
3. Ícone de conversas no cabeçalho, com a quantidade de mensagens não lidas.

## Fora do escopo
- Aviso por e-mail, celular, som ou navegador com a aplicação fechada.
- "Digitando...", quem está online e mostrar a quem enviou se a mensagem foi lida.
- Foto, arquivo e link clicável na mensagem.
- Editar, apagar, arquivar e buscar mensagem ou conversa.
- Bloquear ou denunciar uma pessoa.
- Conversa em grupo, ou sem um imóvel como assunto.
- Ligar o interesse enviado sem login à conta de quem o enviou, e mudar a tela "Candidatos".
- Conta de um tipo diferente para quem quer alugar, e um menu próprio para ela.
- Conversas nos dados de exemplo.

## Conceitos
| Termo | O que é |
|---|---|
| Conta | O cadastro com e-mail e senha que já existe. Hoje é chamado de conta de proprietário, mas começa sem imóveis e serve também a quem quer alugar |
| Interessado | Conta que começa uma conversa sobre um imóvel que não é dela. Pode ou não ter enviado um interesse |
| Conversa | Troca de mensagens entre um interessado e o dono de um imóvel, sobre esse imóvel |
| Participantes | O interessado e o dono do imóvel. São sempre dois |
| Não lida | Mensagem que a outra pessoa enviou e que o participante ainda não viu |

"Mensagem" aqui é a da conversa. O campo "Mensagem" do formulário "Alugar" continua fazendo parte do interesse.

## Regras de negócio

### Começar
- **RN01 - QUANDO** alguém abre a tela de um imóvel ativo que não é seu **ENTÃO** vê "Conversar com o proprietário" junto de "Alugar", com ou sem login e tenha ou não enviado interesse (P3). Na tela do próprio imóvel o botão não aparece.
- **RN02 - SE** quem usa o botão não tiver feito login **ENTÃO** vai para a tela de login, que explica que a conversa pede uma conta e oferece criar (P1). Depois de entrar ou de criar a conta, chega à conversa daquele imóvel, e não a "Meus imóveis" ou "Meu perfil". Se o imóvel for da própria pessoa, chega à tela dele.
- **RN03 -** Enviar interesse por "Alugar" continua sem exigir login. As telas de login e de cadastro deixam de dizer que a conta é só para quem anuncia.
- **RN04 - QUANDO** a primeira mensagem é enviada **ENTÃO** a conversa passa a existir para os dois participantes. Abrir a tela e sair sem enviar não grava nada nem avisa o proprietário.
- **RN05 -** Existe no máximo uma conversa por imóvel e interessado, mesmo com dois envios ao mesmo tempo. Usar o botão de novo abre a que já existe.
- **RN06 - SE** o imóvel estiver inativo, não existir ou for da própria pessoa **ENTÃO** a API recusa o começo da conversa. O proprietário responde às conversas que recebe, mas não começa uma (P4).

### Conversa
- **RN07 - QUANDO** um participante abre a conversa **ENTÃO** vê o nome e a foto do outro, ou a inicial do nome, e também a capa, o tipo, o bairro e a cidade do imóvel. O imóvel ativo leva à tela dele, e o inativo é identificado como tal.
- **RN08 -** As mensagens aparecem da mais antiga para a mais nova, com data e hora, e a tela abre no fim. As da própria pessoa se distinguem das do outro por mais do que a cor, inclusive para leitor de tela.
- **RN09 - QUANDO** uma mensagem é exibida **ENTÃO** mantém as quebras de linha, e qualquer código ou endereço digitado nela aparece como texto comum.
- **RN10 - QUANDO** ele usa "Enviar" ou a tecla Enter **ENTÃO** a mensagem é gravada, aparece no fim da conversa, e o campo fica vazio. Shift+Enter quebra a linha.
- **RN11 - SE** a mensagem estiver vazia, tiver só espaços ou passar de 1000 caracteres (P6) **ENTÃO** nada é gravado, e ele vê o motivo.
- **RN12 - SE** o envio falhar **ENTÃO** a tela avisa, e o texto continua no campo para tentar de novo.
- **RN13 - QUANDO** a conversa tem mais de 30 mensagens **ENTÃO** a tela abre com as 30 mais novas, e "Ver mensagens anteriores" traz as 30 de antes sem tirar do lugar o que ele estava lendo.
- **RN14 -** Conversa e mensagem **NUNCA** são alteradas nem apagadas.
- **RN15 - SE** o imóvel for inativado **ENTÃO** as conversas que já existem continuam, e os dois ainda podem enviar mensagens (P5).

### Aviso
- **RN16 - ENQUANTO** houver login **ENTÃO** todas as telas mostram no cabeçalho, ao lado do sino, o ícone que leva a "Conversas". Sem login ele não aparece, abrir "Conversas" leva ao login, e a API recusa qualquer operação de conversa.
- **RN17 - ENQUANTO** houver mensagens não lidas **ENTÃO** o ícone mostra quantas são, somando todas as conversas, com "99+" acima de 99. Sem nenhuma, não mostra número.
- **RN18 - QUANDO** chega uma mensagem com a aplicação aberta **ENTÃO** o número do ícone muda em até 10 segundos e, se a conversa dela estiver aberta, a mensagem aparece em até 5 segundos, sem recarregar a tela (P2).
- **RN19 - SE** a mensagem chegar enquanto ele lê as antigas **ENTÃO** a tela não sai do lugar e mostra "Nova mensagem", que leva ao fim da conversa.
- **RN20 - ENQUANTO** a conversa estiver aberta e a aba à vista **ENTÃO** as mensagens do outro contam como lidas, inclusive as anteriores que não foram carregadas. A leitura vale para a conta, em qualquer navegador. Com a aba escondida nada é marcado e, na volta, a conversa é atualizada na hora.
- **RN21 -** Mensagem **NUNCA** gera notificação no sino, que continua só com os candidatos.

### Lista de conversas
- **RN22 - QUANDO** ele abre "Conversas" **ENTÃO** vê as dos próprios imóveis e as que começou, juntas, da que tem a mensagem mais nova para a mais antiga. São 10 por página, com os controles da 008.
- **RN23 -** Cada conversa da lista mostra o outro participante, o tipo e o bairro do imóvel, o começo da última mensagem, a data e a hora dela e quantas não foram lidas, com destaque que não depende só da cor. A lista aberta acompanha as mensagens que chegam, no prazo do ícone (RN18).
- **RN24 - SE** não houver conversa **ENTÃO** a tela diz isso e leva aos imóveis para alugar.

### Falhas e proteção
- **RN25 - SE** a lista ou a conversa não puder ser carregada **ENTÃO** a tela avisa e oferece tentar de novo. **SE** a falha for em uma verificação automática **ENTÃO** nada muda na tela, e o sistema tenta de novo sozinho.
- **RN26 -** Só os participantes leem a conversa, enviam mensagem nela ou a marcam como lida. Para qualquer outra conta, a resposta é a mesma de uma conversa que não existe.
- **RN27 -** A conversa **NUNCA** devolve o e-mail nem o telefone do outro participante, e o texto das mensagens **NUNCA** vai para o endereço da tela.
- **RN28 - SE** uma conta enviar mais de 20 mensagens em um minuto, somando todas as conversas (P6), **ENTÃO** a API recusa as seguintes, e a tela diz para esperar um pouco, sem perder o texto.
- **RN29 -** A API **NUNCA** devolve mais de 10 conversas nem mais de 30 mensagens por consulta, e quem chama não escolhe a quantidade.
- **RN30 - SE** a sessão vencer com a conversa aberta **ENTÃO** a pessoa continua na tela, com o que digitou, até tentar enviar. Aí o login é pedido e, depois dele, ela volta à conversa.

### Aparência
- **RN31 - QUANDO** a tela tem de 320 px de largura para cima **ENTÃO** o cabeçalho com o ícone novo, a lista e a conversa não têm rolagem horizontal, mesmo com uma palavra de 1000 letras na mensagem.

## Critérios de aceite
Nos exemplos, o Pancho é dono da casa em Campeche, e a Rita tem conta, mas nenhum imóvel.

### Começar
- **CA01 (RN01, RN06): quem vê o botão**
  - **Dado** a casa em Campeche ativa
  - **Quando** um visitante, a Rita e o Pancho abrem a tela dela
  - **Então** os dois primeiros veem "Conversar com o proprietário" ao lado de "Alugar", e o Pancho não
- **CA02 (RN02): sem login**
  - **Dado** um visitante na tela da casa
  - **Quando** ele usa o botão e entra como Rita e, em outra vez, cria uma conta nova
  - **Então** nos dois casos vê antes o motivo do login e depois chega à conversa da casa, pronta para escrever
- **CA03 (RN02): login do próprio dono**
  - **Dado** um visitante na tela da casa
  - **Quando** ele usa o botão e entra como Pancho
  - **Então** chega à tela da casa, que diz que o imóvel é dele
- **CA04 (RN03): interesse continua igual**
  - **Dado** ninguém logado
  - **Quando** um visitante envia um interesse na casa e depois abre o login e o cadastro
  - **Então** o interesse é aceito, e nenhuma das duas telas diz que a conta é só para quem anuncia
- **CA05 (RN04): conversa vazia não existe**
  - **Dado** a Rita, sem conversas
  - **Quando** ela abre a conversa da casa e sai sem enviar, e depois volta e envia "Aceita gato?"
  - **Então** a lista do Pancho continua vazia no primeiro momento e, no segundo, mostra a conversa com a Rita
- **CA06 (RN05): uma por imóvel**
  - **Dado** uma conversa da Rita sobre a casa
  - **Quando** ela usa o botão de novo e, em outro imóvel, a API recebe duas primeiras mensagens dela ao mesmo tempo
  - **Então** o botão abre a conversa que já existe, e no outro imóvel fica uma conversa só, com as duas mensagens
- **CA07 (RN06): começo recusado**
  - **Dado** um imóvel inativo, um que não existe e a casa do Pancho
  - **Quando** a API recebe da Rita uma primeira mensagem nos dois primeiros, e do Pancho uma na própria casa
  - **Então** recusa as três e não grava nada

### Conversa
- **CA08 (RN07, RN08, RN10): ida e volta**
  - **Dado** a pergunta "Aceita gato?" da Rita
  - **Quando** o Pancho abre a conversa, digita uma resposta de duas linhas com Shift+Enter e envia com Enter
  - **Então** os dois veem as duas mensagens em ordem, com data e hora, o nome um do outro e os dados da casa, e cada um distingue as suas sem depender da cor
- **CA09 (RN09): texto comum**
  - **Dado** uma mensagem com dois parágrafos, o trecho `<b>oi</b>` e um endereço `https://`
  - **Quando** o outro participante abre a conversa
  - **Então** vê os parágrafos separados e o resto como foi digitado, sem link
- **CA10 (RN11): mensagem inválida**
  - **Dado** a conversa aberta
  - **Quando** a API e a tela recebem um texto só com espaços e outro com 1001 caracteres, e depois um com 1000
  - **Então** os dois primeiros são recusados com o motivo, e o último é gravado
- **CA11 (RN12): envio que falha**
  - **Dado** uma mensagem digitada e a API fora do ar
  - **Quando** a Rita envia, e tenta de novo com a API no ar
  - **Então** vê o aviso com o texto ainda no campo e, depois, a mensagem na conversa
- **CA12 (RN13, RN29): conversa longa**
  - **Dado** uma conversa com 70 mensagens
  - **Quando** a Rita a abre e usa "Ver mensagens anteriores" até o fim, com uma mensagem chegando no meio
  - **Então** vê 30, 60 e todas, sem repetir nem pular nenhuma, e o que estava lendo não sai do lugar
- **CA13 (RN14): nada se apaga**
  - **Dado** uma conversa com mensagens
  - **Quando** as operações da API são listadas
  - **Então** nenhuma altera nem apaga conversa ou mensagem
- **CA14 (RN07, RN15): imóvel inativado**
  - **Dado** a conversa da Rita sobre a casa
  - **Quando** o Pancho inativa a casa, e cada um envia uma mensagem
  - **Então** as duas são gravadas, e a conversa mostra a casa como inativa, sem link para ela

### Aviso
- **CA15 (RN16): acesso**
  - **Dado** ninguém logado
  - **Quando** o visitante olha o cabeçalho e abre "Conversas", e a API recebe cada operação de conversa
  - **Então** o ícone não aparece, ele vai para o login, e a API recusa todas
- **CA16 (RN17, RN18, RN21): contador**
  - **Dado** o Pancho parado em outra tela, sem mensagens não lidas
  - **Quando** a Rita envia 3 mensagens e outra conta envia 1, e depois o total chega a 100
  - **Então** em até 10 segundos o ícone mostra "4" e depois "99+", sem recarregar, e o sino não muda
- **CA17 (RN18, RN20): conversa aberta dos dois lados**
  - **Dado** o Pancho e a Rita com a mesma conversa aberta e à vista
  - **Quando** a Rita envia uma mensagem
  - **Então** ela aparece para o Pancho em até 5 segundos, já lida, e o ícone dele fica sem número, também em outro navegador
- **CA18 (RN19): lendo as antigas**
  - **Dado** o Pancho no começo de uma conversa de 30 mensagens
  - **Quando** a Rita envia outra
  - **Então** a tela dele fica onde está e mostra "Nova mensagem", que leva ao fim
- **CA19 (RN20): aba escondida**
  - **Dado** o Pancho com a conversa aberta e outra aba na frente
  - **Quando** a Rita envia uma mensagem e, depois de um minuto, ele volta à aba
  - **Então** ela continua não lida até ele voltar, e aparece na hora em que volta
- **CA20 (RN20): muitas não lidas**
  - **Dado** 45 mensagens não lidas em uma conversa
  - **Quando** o Pancho a abre e só vê as 30 mais novas
  - **Então** as 45 contam como lidas

### Lista de conversas
- **CA21 (RN22, RN23, RN29): lista**
  - **Dado** o Pancho com 11 conversas nos imóveis dele e 1 que começou no imóvel de outro
  - **Quando** ele abre "Conversas" e, com a tela aberta, chega uma mensagem na mais antiga
  - **Então** vê 10 na primeira página e 2 na segunda, com os dados da RN23, e a que recebeu a mensagem passa para o topo com a marca de não lida
- **CA22 (RN24): sem conversas**
  - **Dado** uma conta nova
  - **Quando** ela abre "Conversas"
  - **Então** vê que não há nenhuma e o caminho para os imóveis

### Falhas, proteção e aparência
- **CA23 (RN25): falhas**
  - **Dado** a API fora do ar, e depois uma conversa aberta com um texto digitado
  - **Quando** a pessoa abre a lista e uma conversa, e, no segundo caso, uma verificação automática falha
  - **Então** vê o aviso com "Tentar de novo" nas duas telas e, no segundo caso, nada muda e o texto continua no campo
- **CA24 (RN26): terceiro**
  - **Dado** a conversa entre a Rita e o Pancho, e uma terceira conta que também é dona de imóveis
  - **Quando** ela tenta pela API ler, enviar e marcar como lida essa conversa, e depois uma que não existe
  - **Então** recebe a mesma recusa nos dois casos, nada é gravado, e a conversa não aparece na lista dela
- **CA25 (RN27): dados pessoais**
  - **Dado** a Rita e o Pancho com telefone preenchido no perfil
  - **Quando** cada um consulta a conversa e a lista
  - **Então** a resposta da API não tem e-mail nem telefone de ninguém, e o endereço da tela não tem texto de mensagem
- **CA26 (RN28): excesso**
  - **Dado** a Rita com 20 mensagens enviadas no último minuto, em duas conversas
  - **Quando** ela envia mais uma, e tenta de novo um minuto depois
  - **Então** a primeira é recusada com o aviso e o texto no campo, e a segunda é gravada
- **CA27 (RN30): sessão vencida**
  - **Dado** a Rita com um texto digitado na conversa e a sessão vencida
  - **Quando** uma verificação automática é recusada, e depois ela envia
  - **Então** a tela e o texto ficam onde estão até o envio, que pede o login e depois volta à conversa
- **CA28 (RN31): larguras**
  - **Dado** o Pancho com "99+" no sino e no ícone de conversas, e uma mensagem de 1000 letras sem espaço
  - **Quando** a lista e a conversa são abertas com 1280, 960, 768, 375 e 320 px de largura
  - **Então** tudo cabe sem rolagem horizontal, e os dois ícones continuam no cabeçalho

## O que muda nas specs anteriores
| Antes | Passa a ser |
|---|---|
| 002: o proprietário é o único com login, e login para quem quer alugar está fora do escopo | A mesma conta serve a quem quer alugar, e só a conversa a exige (RN02). O interesse segue sem login (RN03) |
| RN01 da 002 e RN02 da 006: entrar leva a "Meus imóveis", e criar a conta leva a "Meu perfil" | Continua assim, menos quando o login foi pedido por uma conversa (RN02 e RN30) |
| RN18 da 002: a tela do imóvel oferece "Alugar" | Oferece também "Conversar com o proprietário" (RN01) |
| RN19 da 002: imóvel inativo não é mostrado ao visitante | A tela dele continua indisponível, mas quem já conversa sobre ele ainda vê capa, tipo, bairro e cidade na conversa (RN07) |
| 006: conta para quem quer alugar está fora do escopo | A conta que já existe atende aos dois (RN02) |
| 007: responder por dentro do sistema está fora do escopo | O proprietário responde às conversas que recebe. WhatsApp, telefone e e-mail continuam em "Candidatos" |

## Restrições do projeto
- Depende da 008, que está em execução: usa os controles de página dela.
- Nenhuma invariante da skill `aluguel` muda. A 5 (não apagar) passa a valer também para conversa e mensagem (RN14).
- Nenhuma biblioteca nova nem conexão permanente, como na 003: a tela pergunta à API de tempos em tempos.
- A invariante 9 da skill `backend` só prevê dado privado de um dono. A conversa é o primeiro com dois participantes (RN26), e a invariante precisa ser ampliada na colheita.

## Limites aceitos
- Quem fecha a aplicação só descobre a resposta quando volta, porque o sistema não envia e-mail nem aviso ao celular.
- Quem esquece a senha perde o acesso às conversas, porque ainda não há recuperação (006).
- O proprietário não consegue bloquear quem incomoda. O que existe é o limite por minuto (RN28).
- A mesma pessoa pode aparecer em "Candidatos" e em "Conversas" sem que o sistema diga que é a mesma. Ligar as duas pelo e-mail não é seguro, porque ele não é confirmado.
- Se só a resposta do envio se perder, a tela avisa que falhou, mas a mensagem foi gravada. Ela aparece na conversa em até 5 segundos, e quem reenviar antes disso manda duas vezes.
- O texto digitado se perde quando o envio pede login (RN30).

## Decisões confirmadas
Nenhuma pergunta em aberto. As seis propostas foram aceitas pelo dono do projeto em 25/12/2026.

- [x] **P1 - O candidato precisa de conta para conversar?** Sim, a mesma conta que já existe.
- [x] **P2 - A mensagem pode demorar até 5 segundos na conversa aberta e até 10 no ícone?** Sim. O prazo do ícone é o mesmo do sino (RN05 da 003), e nada novo precisa ser instalado.
- [x] **P3 - Dá para conversar sem ter enviado interesse?** Sim. Quem já enviou o interesse sem conta não consegue enviar de novo com o mesmo e-mail (RN37 da 002) e ficaria sem poder conversar.
- [x] **P4 - O proprietário também pode começar a conversa?** Não por enquanto. O interesse não diz de que conta veio, então não haveria para quem enviar.
- [x] **P5 - Inativar o imóvel encerra as conversas dele?** Não. O imóvel costuma ser inativado justamente quando o aluguel é acertado, e os dois ainda podem ter o que combinar. Só conversa nova é recusada.
- [x] **P6 - Os limites estão bons?** Sim: 1000 caracteres por mensagem, como no formulário "Alugar", e 20 mensagens por minuto por conta.
