# Spec 007: Candidatos em um lugar só

Status: aprovada

> Alterada em parte pela [spec 008](../008-paginacao/spec.md): a tela mostra 10 candidatos por página (RN02), e abrir
> "Candidatos" desconta do sino só os pedidos mostrados (P2).
>
> Alterada em parte pela [spec 009](../009-chat/spec.md): o proprietário responde por dentro do sistema às conversas que
> recebe, o que aqui estava fora do escopo. O contato por WhatsApp, telefone e e-mail continua nesta tela.

## Motivação
Quem tem vários imóveis precisa abrir os candidatos de um por um para saber quem quer alugar. O único lugar que junta
todos é o sino, que mostra só os 20 pedidos mais recentes, sem telefone, e-mail nem mensagem. E a tela de candidatos é
uma sequência de textos: não mostra o imóvel, não separa o que é novo e não ajuda a responder. Esta feature reúne todos
os pedidos em uma tela, com o que o proprietário precisa para decidir e entrar em contato.

## Escopo
1. Tela "Candidatos", com os pedidos de todos os imóveis do proprietário.
2. Filtro por imóvel, "Só novos" e busca por nome ou e-mail.
3. Contato por WhatsApp, telefone e e-mail a partir de cada pedido.
4. Quantidade de candidatos em cada cartão de "Meus imóveis".

## Fora do escopo
- Marcar a situação do pedido, como "em contato" ou "descartado", e escrever anotações sobre ele.
- Apagar ou arquivar pedido, e marcar como não visto.
- Responder por dentro do sistema. O contato continua acontecendo fora dele.
- Transformar candidato em inquilino ou gerar contrato.
- Escolher a ordem da lista e paginação.
- Atualizar sozinha a lista que já está aberta. O sino continua avisando, e o clique nele atualiza (RN08 da 003).

## Conceitos
| Termo | O que é |
|---|---|
| Pedido | Um interesse enviado por um candidato em um imóvel. A mesma pessoa pode ter vários, um por imóvel |
| Novo | Pedido que o proprietário ainda não tinha visto quando abriu a tela. É a "não lida" da 003 |

## Regras de negócio

### Tela
- **RN01 - ENQUANTO** houver proprietário logado **ENTÃO** o menu do cabeçalho mostra "Candidatos" depois de "Meus imóveis", em qualquer largura de tela. Sem login, abrir a tela leva ao login, e a API recusa a consulta.
- **RN02 - QUANDO** ele abre "Candidatos" pelo menu **ENTÃO** vê os pedidos de todos os seus imóveis, ativos e inativos, do mais recente ao mais antigo, e quantos são.
- **RN03 -** Cada pedido mostra nome, data e hora, mensagem, telefone e e-mail do candidato, e também foto, tipo, bairro e valor do imóvel. Imóvel inativo é identificado como tal, e o ativo leva à tela dele. Pedido sem mensagem não mostra espaço para ela.
- **RN04 - QUANDO** a mensagem é exibida **ENTÃO** mantém as quebras de linha, e qualquer código digitado nela aparece como texto comum.
- **RN05 -** Os dados de um candidato **NUNCA** são devolvidos a quem não é dono do imóvel que ele pediu.

### Filtros e busca
- **RN06 - QUANDO** ele escolhe um imóvel no filtro **ENTÃO** vê só os pedidos desse imóvel. Os dados do imóvel aparecem uma vez, acima da lista e com o endereço completo, e não se repetem em cada pedido.
- **RN07 -** O filtro oferece os imóveis do proprietário que têm ao menos um pedido. Dois imóveis do mesmo tipo no mesmo bairro são diferenciados pelo endereço.
- **RN08 - QUANDO** ele marca "Só novos" **ENTÃO** vê só os pedidos com a marca "Novo" (RN12).
- **RN09 - QUANDO** ele digita na busca **ENTÃO** vê só os pedidos em que o nome ou o e-mail contém o texto, sem diferenciar maiúsculas nem acentos, e sem precisar de botão.
- **RN10 - QUANDO** há mais de um filtro **ENTÃO** só aparecem os pedidos que atendem a todos, e a quantidade acompanha.
- **RN11 - QUANDO** ele recarrega a página ou volta a ela **ENTÃO** o imóvel escolhido continua, porque fica no endereço da página. O texto da busca **NUNCA** vai para o endereço, porque é dado pessoal do candidato.

### Novos
- **RN12 - QUANDO** a lista mostra um pedido ainda não visto **ENTÃO** ele aparece com a marca "Novo" e passa a contar como lido no sino. A marca continua até ele sair da tela ou atualizá-la (P2).

### Contato
- **RN13 - QUANDO** ele usa o telefone ou o e-mail do pedido **ENTÃO** abre a ligação ou a mensagem para aquele candidato.
- **RN14 - SE** o telefone for celular **ENTÃO** o pedido oferece também "WhatsApp", que abre a conversa em outra aba com um texto inicial, com o nome do candidato e o imóvel. Nada é enviado sem o proprietário confirmar no WhatsApp (P3). Telefone fixo não mostra o botão.

### Caminhos até a tela
- **RN15 - QUANDO** ele usa "Candidatos" em um cartão de "Meus imóveis", "Ver candidatos" na tela do imóvel ou uma notificação do sino **ENTÃO** abre esta mesma tela, com aquele imóvel já escolhido. O endereço antigo, `/meus-imoveis/:id/candidatos`, leva ao mesmo lugar (P1).
- **RN16 - QUANDO** ele volta para "Meus imóveis" pelo botão do navegador **ENTÃO** os filtros de lá continuam aplicados.
- **RN17 - QUANDO** "Meus imóveis" é carregada **ENTÃO** o botão "Candidatos" de cada cartão mostra quantos pedidos o imóvel tem e quantos são novos. Sem nenhum, mostra só "Candidatos".

### Casos sem resultado e falhas
- **RN18 - SE** não houver pedido **ENTÃO** a tela diz isso, com textos diferentes para: nenhum pedido ainda, nenhum no imóvel escolhido, e nenhum que atenda à busca ou a "Só novos". O último oferece limpar os filtros.
- **RN19 - SE** o imóvel do endereço não existir ou for de outro proprietário **ENTÃO** a tela avisa que ele não foi encontrado, igual nos dois casos, e oferece ver todos os candidatos.
- **RN20 - SE** a lista não puder ser carregada **ENTÃO** a tela avisa e oferece tentar de novo.

### Aparência
- **RN21 - QUANDO** a tela tem 768 px de largura ou mais **ENTÃO** o imóvel fica ao lado dos dados do candidato. Em telas menores fica abaixo deles. A partir de 320 px, não há rolagem horizontal.

## Critérios de aceite
Os exemplos usam estes pedidos do Pancho, todos já vistos, salvo quando o critério diz outra coisa:

| Candidato | Telefone | Imóvel | Enviado em |
|---|---|---|---|
| Rita Lima, `rita@example.com` | (31) 99999-0000 | Casa em Campeche | 25/12, 14:20 |
| José Reis, `jose@example.com` | (48) 3333-0000 | Casa em Campeche, com a mensagem "Aceita gato?" | 24/12, 9:05 |
| Rita Lima, `rita@example.com` | (31) 99999-0000 | Apartamento em Bela Vista, inativado depois | 20/12, 10:00 |

### Tela
- **CA01 (RN01, RN05): acesso**
  - **Dado** ninguém logado, e depois outro proprietário logado, sem pedidos
  - **Quando** cada um abre "Candidatos", e a API recebe a consulta sem login
  - **Então** o visitante vai para o login, a API recusa, e o outro proprietário não recebe nenhum pedido do Pancho
- **CA02 (RN02, RN03): todos em um lugar**
  - **Dado** o Pancho logado
  - **Quando** ele abre "Candidatos" pelo menu
  - **Então** vê "3 candidatos", na ordem da tabela, cada um com os próprios dados e os do imóvel, e o de Bela Vista identificado como inativo
- **CA03 (RN04): mensagem**
  - **Dado** uma mensagem com dois parágrafos e o trecho `<b>oi</b>`
  - **Quando** o Pancho abre a tela
  - **Então** vê os dois parágrafos separados e o trecho escrito como foi digitado

### Filtros e busca
- **CA04 (RN06, RN07, RN11): por imóvel**
  - **Dado** um terceiro imóvel do Pancho, sem pedidos
  - **Quando** ele abre o filtro, escolhe a casa em Campeche e recarrega a página
  - **Então** o filtro só oferece os dois imóveis com pedidos, a lista mostra a Rita e o José, o endereço da casa aparece uma vez, e a escolha continua depois de recarregar
- **CA05 (RN09, RN10, RN11): busca**
  - **Dado** a tela com todos os pedidos
  - **Quando** o Pancho digita "jose", depois "RITA@" e, por fim, escolhe também a casa em Campeche
  - **Então** vê o José, depois os dois pedidos da Rita e, no fim, só o dela em Campeche, com a quantidade certa em cada caso e sem o texto no endereço da página
- **CA06 (RN08, RN12): novos**
  - **Dado** só o pedido da Rita em Campeche ainda não visto, com o sino mostrando "1"
  - **Quando** o Pancho abre a tela, marca "Só novos" e depois recarrega a página
  - **Então** vê a marca "Novo" só nela, o sino deixa de mostrar número, a lista fica só com ela e, depois de recarregar, não há mais nenhum novo
- **CA07 (RN12): vê só um imóvel**
  - **Dado** um pedido não visto em cada um dos dois imóveis
  - **Quando** o Pancho abre a tela já com a casa em Campeche escolhida
  - **Então** só o pedido dela passa a contar como lido, e o sino mostra "1"

### Contato
- **CA08 (RN13, RN14): celular e fixo**
  - **Dado** os pedidos da Rita e do José
  - **Quando** o Pancho olha as opções de contato
  - **Então** os dois têm telefone e e-mail, e só a Rita tem "WhatsApp", que abre a conversa com o número dela e um texto com o nome dela e "Casa em Campeche"

### Caminhos até a tela
- **CA09 (RN15): mesma tela por todos os caminhos**
  - **Dado** o Pancho logado
  - **Quando** ele parte do cartão da casa em "Meus imóveis", da tela da casa, de uma notificação dela e do endereço antigo
  - **Então** chega sempre a "Candidatos" com a casa escolhida
- **CA10 (RN15): notificação com a tela aberta**
  - **Dado** o Pancho em "Candidatos", com a casa escolhida
  - **Quando** chega um pedido na casa e ele clica na notificação
  - **Então** o pedido novo aparece no topo, sem recarregar a página
- **CA11 (RN16): volta para "Meus imóveis"**
  - **Dado** "Meus imóveis" filtrada por "Casa"
  - **Quando** ele abre os candidatos de um cartão e usa o voltar do navegador
  - **Então** a lista continua filtrada por "Casa"
- **CA12 (RN17): quantidade nos cartões**
  - **Dado** a casa com 2 pedidos, 1 deles não visto, e um imóvel sem pedidos
  - **Quando** o Pancho abre "Meus imóveis"
  - **Então** o cartão da casa mostra 2 candidatos e 1 novo, e o outro mostra só "Candidatos"

### Casos sem resultado, falhas e aparência
- **CA13 (RN18): sem resultado**
  - **Dado** um proprietário sem pedidos, e o Pancho
  - **Quando** o primeiro abre a tela, e o Pancho abre um imóvel sem pedidos e depois busca "xyz"
  - **Então** cada caso tem o próprio texto, e o da busca oferece limpar os filtros
- **CA14 (RN19): imóvel de outro**
  - **Dado** o endereço da tela com um imóvel de outro proprietário, e depois com um que não existe
  - **Quando** o Pancho abre cada um
  - **Então** vê o mesmo aviso nos dois casos, sem dado do imóvel, e o caminho para ver todos
- **CA15 (RN20): falha**
  - **Dado** a API fora do ar
  - **Quando** ele abre a tela e, com a API de volta, usa "Tentar de novo"
  - **Então** vê o aviso e, depois, a lista
- **CA16 (RN01, RN21): larguras**
  - **Dado** o Pancho logado, com um pedido de mensagem longa
  - **Quando** a tela é aberta com 1280, 375 e 320 px de largura
  - **Então** o imóvel fica ao lado no primeiro caso e abaixo nos outros, o menu mostra os três itens, e não há rolagem horizontal

## O que muda nas specs anteriores
| Antes | Passa a ser |
|---|---|
| RN26 da 002: os candidatos são vistos imóvel por imóvel | Uma tela para todos, com filtro por imóvel (RN02 e RN06) |
| RN21 da 002: "Meus imóveis" dá acesso aos candidatos | O acesso mostra também a quantidade (RN17) |
| RN08 e RN09 da 003: o clique na notificação abre `/meus-imoveis/:id/candidatos`, que marca os mostrados como lidos | Abre "Candidatos" com o imóvel escolhido. A regra de marcar os mostrados não muda, e passa a valer também para a lista com todos |
| RN15 e CA18 da 005: o link "Voltar para meus imóveis" dos candidatos mantém os filtros | A tela é um item do menu e não tem mais esse link. O voltar do navegador mantém os filtros (RN16) |

## Restrições do projeto
- Nenhuma invariante da skill `aluguel` muda. O pedido continua sem poder ser apagado (RN27 da 002).
- O banco não muda: tudo o que a tela mostra já é gravado.
- O WhatsApp é aberto por um link comum, sem chave, conta nem biblioteca. O número do candidato só sai do sistema quando o proprietário clica.

## Decisões confirmadas
Nenhuma pergunta em aberto. Respondidas pelo dono do projeto em 25/12/2026.

- [x] **P1 - A tela de candidatos de cada imóvel deixa de existir separada?** Sim. Os botões e o sino abrem a tela nova com o imóvel já escolhido, e de lá dá para trocar para outro ou ver todos.
- [x] **P2 - Abrir "Candidatos" zera o sino?** Sim, como já acontecia ao abrir os candidatos de um imóvel. A marca "Novo" continua na tela durante a visita, para dar tempo de ver quem chegou.
- [x] **P3 - O WhatsApp já abre com um texto pronto?** Sim, e ele pode ser mudado antes de enviar: "Olá, Rita Lima! Recebi seu interesse em alugar o imóvel Casa em Campeche. Podemos conversar?"
- [x] **P4 - Lista única, agrupada por imóvel ou em duas colunas?** Lista única com filtro.
- [x] **P5 - Marcar a situação de cada pedido?** Não por enquanto, só consultar.
