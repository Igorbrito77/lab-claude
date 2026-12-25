# Spec 004: Localização dos imóveis

Status: aprovada

## Motivação
Hoje o proprietário digita o endereço inteiro à mão, com risco de erro, e quem procura imóvel não tem ideia de onde
ele fica. Esta feature preenche o endereço pelo CEP e mostra um mapa no cadastro e na tela do imóvel.

## Escopo
1. Preenchimento de logradouro, bairro, UF e cidade a partir do CEP, no cadastro e na edição.
2. Mapa no formulário, que acompanha o endereço digitado.
3. Rua, número e mapa com marcador na tela do imóvel, para qualquer pessoa.

## Fora do escopo
- Publicar na internet. A chave escolhida é só para testes (veja "Serviços usados").
- Guardar a posição do imóvel no banco, ou corrigi-la arrastando o marcador.
- Mapa com vários imóveis, busca por região, distância, rotas e Street View.
- Descobrir o CEP a partir do endereço.
- Conferir na API se o CEP existe ou combina com o endereço. Ela continua validando só o formato.

## Conceitos
| Termo | O que é |
|---|---|
| Busca por CEP | Consulta que devolve logradouro, bairro, cidade e UF de um CEP |
| CEP único | CEP que vale para a cidade inteira. Só informa cidade e UF |
| Mapa do cadastro | Mapa do formulário, com marcador no endereço. Só o dono o vê |
| Mapa público | Mapa da tela do imóvel, com marcador no endereço. Qualquer pessoa o vê |

## O que muda nas specs anteriores
| Antes | Passa a ser |
|---|---|
| 001: preenchimento pelo CEP fora do escopo | Entra nesta feature |
| 002, RN29 e RN30: UF e cidade escolhidas à mão | O CEP também as preenche. A cidade continua tendo de ser da lista |
| 002, RN20, CA21 e P3: visitante não vê logradouro, número, complemento e CEP | Passa a ver logradouro e número. Complemento e CEP continuam só com o dono (RN17) |

A mudança vale também para os imóveis já cadastrados: rua e número deles ficam públicos quando esta feature entrar.

## Regras de negócio

### Endereço pelo CEP
- **RN01 - QUANDO** o proprietário completa os 8 dígitos do CEP, com ou sem hífen, **ENTÃO** o sistema busca o endereço e preenche logradouro, bairro, UF e cidade, sem precisar de botão. Número e complemento não mudam.
- **RN02 - QUANDO** a busca preenche um campo **ENTÃO** substitui o que estava nele, e o campo continua editável.
- **RN03 - SE** o CEP não informar logradouro ou bairro **ENTÃO** esses campos ficam para digitar: o que veio de um CEP anterior é limpo, e o que a pessoa digitou é mantido.
- **RN04 - QUANDO** a busca devolve a cidade **ENTÃO** o campo recebe o nome como está na lista da UF, comparado sem diferenciar acentos e maiúsculas. Se não estiver na lista, a cidade fica vazia para a pessoa escolher.
- **RN05 - QUANDO** o proprietário abre a edição **ENTÃO** nenhum campo muda. A busca só acontece se ele alterar o CEP.
- **RN06 - SE** o CEP não existir **ENTÃO** a tela avisa junto do campo e nenhum outro campo muda. O aviso não impede salvar, porque um CEP novo pode ainda não estar na base.
- **RN07 - SE** a busca falhar ou passar de 5 segundos **ENTÃO** a tela avisa, e o endereço pode ser digitado como hoje.
- **RN08 - SE** o CEP for alterado antes de a resposta chegar **ENTÃO** só vale a resposta do último.

### Mapa do cadastro
- **RN09 - QUANDO** a tela tem 1280 px de largura ou mais **ENTÃO** o mapa fica à direita dos campos. Em telas menores fica logo abaixo dos campos de endereço, sem rolagem horizontal.
- **RN10 - ENQUANTO** faltar UF ou cidade **ENTÃO** o lugar do mapa mostra "Preencha o endereço para ver o mapa", e nada é pedido ao Google.
- **RN11 - QUANDO** logradouro, número, bairro, cidade, UF ou CEP mudam e a pessoa fica 1 segundo sem digitar **ENTÃO** o mapa vai para o novo endereço, com um marcador. Vale também para o preenchimento pelo CEP e para o endereço já gravado, ao abrir a edição.
- **RN12 - SE** o Google achar só a rua, o bairro ou a cidade **ENTÃO** o mapa enquadra o que achou, sem marcador, e avisa "Localização aproximada". Se ele devolver outra rua ou outra coisa no lugar, como uma loja, vale o bairro informado, ou a cidade se nem o bairro for achado.
- **RN13 - SE** o endereço não for achado, ou o Google devolver um local fora da cidade informada, **ENTÃO** a tela avisa, o marcador anterior some e o cadastro continua possível.
- **RN14 -** O mapa **NUNCA** altera o endereço. Mover ou aproximar serve só para olhar, e nenhuma posição é gravada.

### Endereço e mapa na tela do imóvel
- **RN15 - QUANDO** qualquer pessoa abre a tela de um imóvel ativo **ENTÃO** vê o mapa abaixo da galeria. Quando a tela é estreita e tem uma coluna só, ele vem depois das informações e do botão "Alugar".
- **RN16 - QUANDO** qualquer pessoa abre a tela de um imóvel ativo **ENTÃO** vê logradouro e número, junto de bairro, cidade e UF, e o mapa com um marcador nesse endereço. A RN12, a RN13 e a RN14 valem também aqui.
- **RN17 -** Complemento e CEP **NUNCA** são mostrados ao visitante, devolvidos a ele pela API ou usados no mapa público. Os cartões da listagem continuam só com bairro, cidade e UF.

### Falhas e privacidade
- **RN18 - SE** o mapa não puder ser usado, por falta de chave, limite diário, falha ou falta de internet, **ENTÃO** o lugar dele mostra "Mapa indisponível no momento", e o resto da tela funciona, inclusive "Salvar" e "Alugar".
- **RN19 -** Ao ViaCEP vai só o CEP, e ao Google só o endereço, sem o complemento. Valor, descrição, fotos e dados de pessoas **NUNCA** são enviados a eles.
- **RN20 -** O logotipo e os créditos do Google **NUNCA** são cobertos ou escondidos.

## Critérios de aceite

### Endereço pelo CEP
- **CA01 (RN01): CEP completo**
  - **Dado** o cadastro com número "10" e complemento "Apto 2" preenchidos
  - **Quando** o proprietário digita o CEP 01001-000
  - **Então** vê "Praça da Sé", "Sé", SP e "São Paulo" preenchidos, e o número e o complemento continuam iguais
- **CA02 (RN02): campo já preenchido**
  - **Dado** o logradouro "Rua errada" digitado à mão
  - **Quando** ele digita o CEP 01001-000 e depois altera o logradouro
  - **Então** o campo passa a "Praça da Sé" e em seguida aceita a alteração
- **CA03 (RN03): CEP único**
  - **Dado** o endereço preenchido pelo CEP 01001-000
  - **Quando** ele troca o CEP para 35620-000
  - **Então** vê MG e "Abaeté", com logradouro e bairro vazios
- **CA04 (RN03): CEP único com rua digitada**
  - **Dado** o logradouro "Rua A" digitado à mão
  - **Quando** ele digita o CEP 35620-000
  - **Então** "Rua A" continua no campo
- **CA05 (RN04): nome da cidade**
  - **Dado** uma busca que devolve a cidade com acento ou maiúscula diferente da lista, e outra com uma cidade fora dela
  - **Quando** cada resposta chega
  - **Então** a primeira preenche o nome da lista, e a segunda deixa a cidade vazia, com a lista da UF disponível
- **CA06 (RN05): abrir a edição**
  - **Dado** um imóvel gravado com um logradouro diferente do que o CEP dele informa
  - **Quando** o proprietário abre a edição e salva sem mexer no CEP
  - **Então** o logradouro gravado continua o mesmo
- **CA07 (RN06): CEP inexistente**
  - **Dado** o cadastro com o endereço preenchido
  - **Quando** ele digita o CEP 99999-999
  - **Então** vê que o CEP não foi encontrado, nada mais muda e consegue salvar
- **CA08 (RN07): serviço de CEP fora do ar**
  - **Dado** que o serviço de CEP não responde em 5 segundos
  - **Quando** ele digita um CEP
  - **Então** vê o aviso, digita o endereço e consegue salvar
- **CA09 (RN08): duas buscas seguidas**
  - **Dado** a busca de um primeiro CEP ainda em andamento
  - **Quando** ele troca o CEP e a primeira resposta chega por último
  - **Então** o endereço é o do segundo CEP

### Mapa do cadastro
- **CA10 (RN09): posição**
  - **Dado** o formulário de cadastro com endereço preenchido
  - **Quando** ele é aberto com 1280 px e com 375 px de largura
  - **Então** o mapa fica à direita dos campos no primeiro caso e abaixo dos campos de endereço no segundo, sem rolagem horizontal
- **CA11 (RN10): sem endereço**
  - **Dado** o cadastro vazio
  - **Quando** ele é aberto
  - **Então** o lugar do mapa pede o endereço, e nenhum pedido vai para o Google
- **CA12 (RN11): mapa acompanha a digitação**
  - **Dado** o endereço preenchido pelo CEP e já no mapa
  - **Quando** o proprietário digita o número "100", dígito por dígito, sem parar 1 segundo
  - **Então** o mapa é atualizado uma única vez, para o endereço com o número 100
- **CA13 (RN12, RN13): achado em parte e não achado**
  - **Dado** um endereço de que o Google só acha a rua, um para o qual ele devolve outra rua e um para o qual devolve outra cidade
  - **Quando** cada um é preenchido
  - **Então** o primeiro enquadra a rua e o segundo o bairro informado, os dois sem marcador e com "Localização aproximada", e o terceiro avisa que não achou
- **CA14 (RN14): mapa não altera o cadastro**
  - **Dado** o endereço preenchido e o mapa carregado
  - **Quando** ele move e aproxima o mapa, e salva
  - **Então** o endereço gravado é o digitado

### Endereço e mapa na tela do imóvel
- **CA15 (RN15, RN20): posição**
  - **Dado** um imóvel ativo
  - **Quando** a tela dele é aberta com 1280 px e com 375 px de largura
  - **Então** o mapa fica abaixo da galeria no primeiro caso e depois do botão "Alugar" no segundo, sem rolagem horizontal e com o logotipo e os créditos do Google visíveis
- **CA16 (RN16, RN17): endereço para o visitante**
  - **Dado** um imóvel ativo com complemento, e ninguém logado
  - **Quando** o visitante abre a tela dele e, depois, pede o complemento e o CEP direto para a API
  - **Então** vê logradouro, número, bairro, cidade e UF, com o marcador no mapa, e a API não devolve complemento nem CEP
- **CA17 (RN12, RN16): endereço que o Google não acha inteiro**
  - **Dado** um imóvel com a rua "Estrada do Exemplo" e o bairro "Zona Rural", que não existem no Google
  - **Quando** o visitante abre a tela dele
  - **Então** vê o endereço como foi cadastrado, e o mapa mostra a cidade, sem marcador e com "Localização aproximada"

### Falhas e privacidade
- **CA18 (RN18): mapa indisponível**
  - **Dado** a aplicação sem chave, e depois com o limite diário atingido
  - **Quando** alguém cadastra um imóvel e outra pessoa envia interesse nele
  - **Então** as duas ações funcionam, e o lugar do mapa mostra "Mapa indisponível no momento"
- **CA19 (RN19): o que sai para fora**
  - **Dado** um cadastro completo, com valor, descrição e fotos
  - **Quando** ele é preenchido e salvo
  - **Então** os pedidos ao ViaCEP levam só o CEP, e os pedidos ao Google só o endereço

## Serviços usados

### CEP: ViaCEP
Gratuito, sem chave, e aceita chamada direta do navegador. Respondeu em cerca de 0,4 s nos testes de 24/12/2026. O uso
em massa pode ser bloqueado, o que não se aplica a um cadastro digitado.

A BrasilAPI foi descartada: devolveu um endereço para o CEP inexistente 99999-999.

### Mapa: Google, com a Maps Demo Key
Escolhida pelo dono do projeto em 24/12/2026, por não custar nada nem pedir cartão. O que ela impõe,
segundo a [documentação](https://developers.google.com/maps/demo-key) e os
[termos](https://cloud.google.com/terms/maps-platform/demo-project-terms):

| Limite | Efeito aqui |
|---|---|
| 100 pedidos por dia para cada API | Abrir a tela de um imóvel gasta 1 mapa e de 1 a 3 buscas de endereço. Um cadastro gasta 1 mapa e umas 3 buscas |
| Só avaliação e teste, com uso em produção proibido | Serve porque o sistema roda só nesta máquina. Para publicar, seria preciso outra chave |
| O Google pode mudar o limite ou suspender a chave sem aviso | A RN18 garante que nada além do mapa para de funcionar |
| Não inclui o Maps Embed | O mapa é feito com a API JavaScript, e o endereço é localizado com a Geocoding v4 |

As coordenadas do Google só podem ser guardadas por até 30 dias, por isso não vão para o banco.

## Restrições do projeto
- A chave fica no `.env`, na variável `CHAVE_GOOGLE_MAPS`, já criada pelo dono do projeto. No `.env.example` ela entra vazia, porque um valor fictício só trocaria "sem mapa" por "chave inválida".
- A chave não vai para o git, mas aparece no navegador de quem abre a tela, como em todo mapa do Google.
- A chave foi testada em 25/12/2026, em um navegador e fora do projeto. O mapa aparece com e sem marcador, sem marca d'água, e o Google avisa a página quando a chave é inválida. Não foi testada a resposta ao limite diário, para não gastar os 100 pedidos: a RN18 precisa cobrir também uma falha sem aviso.
- A busca de endereço vai com os campos separados, e não em um texto só. No texto único, uma rua inventada virou outra rua, com número e tudo; com os campos separados, o Google devolveu o bairro. Mesmo assim ele troca uma rua por outra: "Avenida Paulista, 1000" em Campinas virou "Rua Nazaré Paulista, 1000". Por isso a RN12 exige conferir a rua devolvida.
- Os testes automáticos simulam o Google e o ViaCEP, para não gastar o limite nem depender de internet.
- Depende da 002. Não depende da 003 (notificações).
- Nenhuma invariante da skill `aluguel` muda, e não há mudança no banco. Na API, só o anúncio passa a ter logradouro e número.

## Decisões confirmadas
Nenhuma pergunta em aberto. Respondidas pelo dono do projeto em 25/12/2026.

- [x] **P1 - O mapa público mostra só a região do bairro?** Não. Quem abre a tela do imóvel vê rua, número e o marcador. Isso muda a RN20 da 002. O visitante não tem login, então vale para qualquer pessoa.
- [x] **P2 - O CEP substitui o que já estava digitado?** Sim, e o campo continua editável.
- [x] **P3 - A chave do Google pode ser opcional?** Sim. Sem ela, a aplicação sobe e só o mapa fica indisponível. É uma exceção autorizada à invariante 6 da skill `backend`.
- [x] **P4 - No celular, o mapa pode vir depois do botão "Alugar"?** Sim.
