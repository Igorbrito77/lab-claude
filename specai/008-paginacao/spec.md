# Spec 008: Paginação das listas

Status: aprovada

## Motivação
As listagens de imóveis e a tela de candidatos trazem tudo de uma vez. Com os 8 imóveis de hoje isso não se nota, mas a
resposta cresce junto com o cadastro, e a listagem pública é aberta por qualquer pessoa. Esta feature divide as listas em
páginas, para o tempo e o tamanho da resposta não dependerem de quantos registros existem.

Medido em 25/12/2026, em um banco separado, com dados gerados:

| Lista | Volume de teste | O banco devolve hoje |
|---|---|---|
| Imóveis para alugar | 9 mil imóveis ativos | 27 mil linhas, uns 12 MB |
| Candidatos de um proprietário | 10 mil pedidos | 30 mil linhas, uns 26 MB |

## Escopo
1. Páginas de 16 imóveis na listagem pública (`/imoveis`) e em "Meus imóveis" (`/meus-imoveis`).
2. Páginas de 10 pedidos em "Candidatos", com filtro, busca e "Só novos" valendo para todos os pedidos.
3. Limite garantido pela API nas três listas e na marcação de pedidos como vistos.
4. Mais dados de exemplo, para haver o que paginar logo depois de instalar: dois proprietários, com imóveis e candidatos.

## Onde mais há listas
Todas as consultas da API que devolvem uma lista foram conferidas.

| Lista | Decisão | Motivo |
|---|---|---|
| Sino de notificações | Fica como está | Já mostra só as 20 mais recentes (RN06 da 003) |
| Número do sino | Fica como está | Devolve só um número. Levou 8 ms para quem tem 10 mil pedidos |
| Municípios e bairros do filtro | Fica como está | São as opções de um campo, e cortar esconderia lugares. Com 9 mil bairros diferentes, um caso extremo, foram 7 ms e 275 kB |
| Quantidade de candidatos em cada cartão | Fica como está | Uma linha curta por imóvel do proprietário. Com mil imóveis, 14 ms |
| Fotos de um imóvel | Fica como está | No máximo 10 (002) |

## Fora do escopo
- Escolher a ordem da lista ou quantos itens cabem na página.
- Rolagem infinita e botão "Carregar mais".
- Limite de tentativas no login, no cadastro e no envio de interesse.
- Mudar o que cada cartão mostra.

## Conceitos
| Termo | O que é |
|---|---|
| Página | Parte da lista mostrada de uma vez. Não confundir com a página do navegador, que aqui é chamada de tela |
| Visita | O tempo entre abrir "Candidatos" e sair, recarregar a tela ou clicar em uma notificação do sino |
| Novo | Pedido que o proprietário ainda não tinha visto quando a visita começou (007) |

## Regras de negócio

### Imóveis para alugar e Meus imóveis
- **RN01 - QUANDO** a listagem é aberta **ENTÃO** mostra até 16 imóveis por página, do mais recente ao mais antigo. Com 1280 px de largura ou mais, são 4 linhas de 4. Em telas menores há menos colunas, com os mesmos 16.
- **RN02 - SE** houver mais de uma página **ENTÃO** aparecem, abaixo da lista, "Anterior", os números das páginas, com a atual em destaque, e "Próxima". Com uma página só, nada disso aparece.
- **RN03 -** A quantidade mostrada é a de todos os imóveis encontrados, e não a da página. Havendo mais de uma, a tela diz também em qual está: "40 imóveis encontrados · página 2 de 3".
- **RN04 - QUANDO** a pessoa muda de página **ENTÃO** a tela volta ao começo da lista, e quem usa teclado ou leitor de tela é levado para lá e informado da página.
- **RN05 - QUANDO** ela muda um filtro, ou alterna entre ativos e inativos, **ENTÃO** a lista volta à página 1.
- **RN06 - QUANDO** ela recarrega a tela, abre um imóvel e volta, ou envia o link a alguém **ENTÃO** a página continua a mesma, porque fica no endereço, junto com os filtros. O voltar do navegador retorna à página em que ela estava antes.
- **RN07 - SE** a página do endereço não for um número válido **ENTÃO** a lista abre na primeira. Se for maior que a última, abre na última.
- **RN08 - QUANDO** o proprietário inativa ou reativa um imóvel **ENTÃO** ele sai da lista, o primeiro da página seguinte ocupa a vaga e a quantidade é atualizada. Se a página ficar vazia, a lista mostra a anterior.

### Candidatos
- **RN09 - QUANDO** a tela é aberta **ENTÃO** mostra até 10 pedidos por página, do mais recente ao mais antigo, com os mesmos controles, a mesma quantidade total e o mesmo retorno ao começo da lista (RN02, RN03 e RN04).
- **RN10 - QUANDO** ele usa o filtro por imóvel, "Só novos" ou a busca **ENTÃO** o resultado vem de todos os pedidos, e não só dos que estão na página, e a lista volta à página 1. O filtro oferece todos os imóveis com ao menos um pedido.
- **RN11 - QUANDO** ele busca por nome ou e-mail **ENTÃO** maiúsculas e acentos continuam sem fazer diferença, e os sinais `%`, `_` e `\` valem como texto comum.
- **RN12 - QUANDO** uma página é mostrada **ENTÃO** só os pedidos dela passam a contar como vistos no sino (P1).
- **RN13 - ENQUANTO** durar a visita **ENTÃO** a marca "Novo" continua nos mesmos pedidos, mesmo que ele mude de página e volte, e "Só novos" continua trazendo todos eles, sem pular nem repetir nenhum.
- **RN14 - QUANDO** um pedido chega durante a visita **ENTÃO** as páginas abertas não mudam. Ele aparece na próxima visita.
- **RN15 - QUANDO** ele clica em uma notificação do sino **ENTÃO** a tela abre na página em que está aquele pedido (P2).
- **RN16 - QUANDO** ele recarrega a tela ou volta a ela **ENTÃO** o imóvel escolhido continua, e a lista começa da página 1. A busca e "Só novos" já se comportam assim (RN11 da 007).

### Falhas e proteção
- **RN17 - SE** uma página não puder ser carregada **ENTÃO** a tela avisa, oferece tentar de novo e mantém a página e os filtros pedidos. Enquanto a próxima não chega, os itens atuais continuam na tela.
- **RN18 -** A API **NUNCA** devolve mais de uma página por consulta nas três listas, e quem chama não escolhe o tamanho dela. Página menor que 1 é recusada.
- **RN19 -** A API recusa marcar como vistos, de uma vez, mais pedidos do que cabem em uma página de candidatos.
- **RN20 -** Quantidade, páginas e opções de filtro **NUNCA** consideram imóvel ou pedido que a pessoa não pode ver: na listagem pública, os inativos; nas outras duas, os de outro proprietário.

### Aparência
- **RN21 - QUANDO** a tela tem menos de 768 px **ENTÃO** os números dão lugar a "Página 2 de 3", entre "Anterior" e "Próxima". Com muitas páginas, em telas maiores, só aparecem a primeira, a última e as vizinhas da atual. A partir de 320 px, não há rolagem horizontal.

### Dados de exemplo
- **RN22 - QUANDO** a aplicação sobe e a Marina ou o Tobias não existe **ENTÃO** quem falta é criado, com imóveis ativos e variados e ao menos 2 fotos em cada: 18 da Marina e 6 do Tobias. Com os 5 do Pancho (RN33 da 002), são 29 imóveis, 18 deles apartamentos.
- **RN23 -** Esses imóveis já vêm com candidatos: 24 pedidos para a Marina, 12 deles ainda não vistos e 13 em um mesmo imóvel, e 4 para o Tobias, 1 não visto. O Pancho continua sem nenhum.
- **RN24 - QUANDO** a aplicação sobe em uma instalação que já tem o Pancho **ENTÃO** os outros dois são acrescentados, e nada do que já existia muda. Os imóveis deles entram com data de cadastro mais antiga, para não tirar da frente os que já estavam na lista. Subir de novo não duplica nem desfaz alteração, como na RN34 da 002.
- **RN25 -** Os três entram com a mesma senha, a `SENHA_PANCHO` do `.env`. Nomes, ruas, telefones e e-mails são fictícios.

## Critérios de aceite

### Imóveis para alugar e Meus imóveis
- **CA01 (RN01, RN02, RN03): três páginas**
  - **Dado** 40 imóveis ativos
  - **Quando** o visitante abre a listagem com 1280 px e vai até a última página
  - **Então** vê 16, 16 e 8 imóveis, sem repetir nem pular nenhum, em linhas de 4, sempre com "40 imóveis encontrados" e a página atual em destaque
- **CA02 (RN02): uma página só**
  - **Dado** exatamente 16 imóveis ativos, e depois 17
  - **Quando** o visitante abre a listagem
  - **Então** não vê controles de página no primeiro caso, e vê duas páginas no segundo
- **CA03 (RN04): teclado**
  - **Dado** a listagem com 40 imóveis, usada só com o teclado
  - **Quando** ele aciona "Próxima"
  - **Então** o foco vai para o começo da lista, e o leitor de tela informa a página 2 de 3
- **CA04 (RN05): filtro volta ao começo**
  - **Dado** a página 3 da listagem, e a página 2 dos ativos em "Meus imóveis"
  - **Quando** a pessoa escolhe Apartamento na primeira e "Inativos" na segunda
  - **Então** as duas mostram a página 1 do novo resultado
- **CA05 (RN06): endereço e voltar**
  - **Dado** a listagem filtrada por Apartamento, na página 2
  - **Quando** o visitante recarrega, abre um imóvel e volta, abre o link em outro navegador e, por fim, usa o voltar
  - **Então** nos três primeiros casos continua na página 2 com o filtro, e o último mostra a página 1 com o filtro
- **CA06 (RN07): página inválida no endereço**
  - **Dado** 40 imóveis ativos
  - **Quando** o endereço pede a página "abc", depois 0 e depois 99
  - **Então** vê a página 1 nos dois primeiros casos e a 3 no último
- **CA07 (RN08): inativar**
  - **Dado** o Pancho com 17 imóveis ativos
  - **Quando** ele inativa um na página 1 e, em outra situação com 17, o único da página 2
  - **Então** a página 1 continua com 16 no primeiro caso, volta a ser mostrada no segundo, e nos dois a quantidade passa a 16

### Candidatos
- **CA08 (RN09, RN10): filtros valem para todos**
  - **Dado** 25 pedidos em dois imóveis, com o único da Rita sendo o mais antigo
  - **Quando** o Pancho abre a tela e busca "rita"
  - **Então** vê 10 pedidos, "25 candidatos · página 1 de 3" e os dois imóveis no filtro e, depois da busca, o da Rita com "1 candidato"
- **CA09 (RN11): busca com acento e sinais**
  - **Dado** pedidos de "José Reis", de `ana_lima@example.com` e de `analima@example.com`
  - **Quando** ele busca "JOSE", depois "ana_" e depois "%"
  - **Então** vê o José, depois só o e-mail com o sinal, e nenhum no último caso
- **CA10 (RN12): o sino conta o que falta ver**
  - **Dado** 12 pedidos não vistos
  - **Quando** o Pancho abre "Candidatos" e depois vai à página 2
  - **Então** o sino passa de "12" para "2" e, na página 2, deixa de mostrar número
- **CA11 (RN13): "Só novos" em mais de uma página**
  - **Dado** 12 pedidos não vistos e 8 já vistos
  - **Quando** ele abre a tela, marca "Só novos", vai à página 2 e volta à 1
  - **Então** vê os 12, sendo 10 e depois 2, todos com a marca "Novo", inclusive ao voltar
- **CA12 (RN14): pedido que chega no meio**
  - **Dado** o Pancho na página 1 de 25 pedidos
  - **Quando** chega um pedido e ele vai à página 2, e depois recarrega a tela
  - **Então** a página 2 não repete o último da página 1, e o pedido novo aparece no topo só depois de recarregar
- **CA13 (RN15): notificação de um pedido antigo**
  - **Dado** 15 pedidos na casa em Campeche, com o do José em 13º lugar
  - **Quando** o Pancho clica na notificação do José
  - **Então** a tela abre com a casa escolhida, na página 2, com o pedido do José
- **CA14 (RN16): recarregar**
  - **Dado** a casa em Campeche escolhida, na página 2
  - **Quando** ele recarrega a tela
  - **Então** a casa continua escolhida, e a lista mostra a página 1

### Falhas, proteção e aparência
- **CA15 (RN17): falha ao mudar de página**
  - **Dado** cada uma das três listas na página 1, com filtro
  - **Quando** a pessoa vai à página 2 com a API fora do ar, e tenta de novo com ela no ar
  - **Então** vê o aviso e, depois, a página 2 com o mesmo filtro
- **CA16 (RN18, RN19): barreira na API**
  - **Dado** mais de uma página em cada lista
  - **Quando** a API recebe um pedido de página 0, um que tenta escolher o tamanho, e a marcação de 11 pedidos de uma vez
  - **Então** recusa os três, e nenhum pedido é marcado
- **CA17 (RN20): só o que a pessoa pode ver**
  - **Dado** 16 imóveis ativos e 5 inativos, e outro proprietário com 30 pedidos
  - **Quando** o visitante abre a listagem, e o Pancho, sem pedidos, abre "Candidatos"
  - **Então** o visitante vê 16 imóveis em uma página só, e o Pancho vê que não há nenhum candidato
- **CA18 (RN21): larguras**
  - **Dado** 320 imóveis ativos, com a página 10 aberta
  - **Quando** a listagem é aberta com 1280, 768, 375 e 320 px de largura
  - **Então** os controles cabem em uma linha, com números nos dois primeiros casos e "Página 10 de 20" nos outros, sem rolagem horizontal

### Dados de exemplo
- **CA19 (RN22, RN23, RN25): instalação nova**
  - **Dado** um banco vazio
  - **Quando** a aplicação sobe
  - **Então** a listagem tem 29 imóveis em 2 páginas, a Marina entra com a senha do `.env` e encontra 18 imóveis em "Meus imóveis" e 24 pedidos em 3 páginas, com "12" no sino
- **CA20 (RN24): instalação que já existia**
  - **Dado** o Pancho com um imóvel alterado e outro inativo
  - **Quando** a aplicação sobe com esta versão, a Marina altera um imóvel dela e a aplicação sobe de novo
  - **Então** a Marina e o Tobias existem uma única vez, os imóveis do Pancho aparecem antes dos deles, e as três alterações continuam

## O que muda nas specs anteriores
| Antes | Passa a ser |
|---|---|
| RN16 e RN21 da 002: as listagens mostram todos os imóveis de uma vez | Mostram 16 por página, na mesma ordem (RN01) |
| RN09 da 003: abrir os candidatos marca como lidos todos os mostrados | A regra não muda, mas são mostrados no máximo 10 de cada vez (RN12) |
| RN12 da 005: a tela informa quantos imóveis foram encontrados | Informa também a página (RN03) |
| RN15 da 005: filtros guardados no endereço | A página também fica (RN06) |
| RN02 da 007: a tela mostra os pedidos de todos os imóveis | Mostra 10 por página (RN09) |
| P2 da 007: abrir "Candidatos" zera o sino | Desconta só os pedidos mostrados. Zera se couberem em uma página (P1) |
| RN33 da 002: os dados de exemplo são o Pancho e 5 imóveis | Somam-se a Marina e o Tobias, com 24 imóveis e 28 pedidos (RN22 e RN23) |
| Paginação fora do escopo em 001, 002, 005 e 007 | Entra nesta |

## Restrições do projeto
- Nenhuma invariante da skill `aluguel` muda.
- `anuncios`, `meusImoveis` e `candidatos` mudam de formato na API, para trazer também o total. O front é o único que as usa e muda junto.
- O texto da busca continua fora do endereço da tela (invariante 6 da skill `frontend`).
- A armadilha 3 da skill `frontend` manda filtrar no navegador justamente por causa do "Só novos". A RN13 resolve isso de outro jeito, e a armadilha precisa ser reescrita na colheita.

## Limites aceitos
- Se alguém publicar um imóvel enquanto outra pessoa muda de página, o último cartão de uma página pode aparecer de novo na seguinte.

## Decisões confirmadas
Nenhuma pergunta em aberto. Respondidas pelo dono do projeto em 25/12/2026, que na mesma data pediu os dados de exemplo.

- [x] **P1 - Com mais de 10 pedidos novos, abrir "Candidatos" deve zerar o sino?** Não. O sino desconta os 10 mostrados e continua avisando dos que faltam, para nenhum pedido ficar esquecido na página 2.
- [x] **P2 - Clicar na notificação de um pedido antigo deve abrir na página em que ele está?** Sim. Sem isso, quem clica em um pedido fora dos 10 mais recentes do imóvel não o encontraria na tela.
