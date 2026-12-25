# Spec 003: Notificações do proprietário

Status: aprovada

> Alterada em parte pela [spec 007](../007-central-candidatos/spec.md): a notificação leva a `/candidatos`, com o imóvel
> escolhido, e não mais a `/meus-imoveis/:id/candidatos` (RN08 e RN09).
>
> Alterada em parte pela [spec 008](../008-paginacao/spec.md): os candidatos são mostrados de 10 em 10, e só os mostrados
> ficam lidos (RN09).

## Motivação
Hoje o proprietário só descobre que alguém quer alugar um imóvel se abrir os candidatos de cada um. Esta feature
avisa assim que o interesse chega e leva direto aos candidatos daquele imóvel.

## Escopo
1. Botão de notificações no cabeçalho, só para o proprietário logado.
2. Uma notificação por candidato.
3. Clique na notificação leva a `/meus-imoveis/:id/candidatos`.

## O que já existe
A tela `/meus-imoveis/:id/candidatos` já lista os candidatos do mais recente para o mais antigo (RN26 da 002).
A ordem não muda. A tela só passa a marcar notificações como lidas (RN09) e a se atualizar quando o clique vem
dela mesma (RN08).

## Fora do escopo
- Notificação por e-mail, celular, som ou aviso do navegador com a aplicação fechada.
- Notificação de qualquer outro evento, como imóvel inativado.
- Apagar notificação ou marcar como não lida.
- Uma tela só de notificações, com o histórico completo.
- Atualizar sozinha a lista de candidatos que já está aberta.

## Conceitos
| Termo | O que é |
|---|---|
| Notificação | Aviso ao dono do imóvel de que chegou um interesse. Cada interesse gera uma |
| Não lida | Notificação de um candidato que o proprietário ainda não viu na tela de candidatos |

## Regras de negócio

### Botão
- **RN01 - ENQUANTO** houver proprietário logado **ENTÃO** todas as telas mostram o botão de notificações no canto superior direito, junto do nome e de "Sair".
- **RN02 - ENQUANTO** não houver proprietário logado **ENTÃO** o botão não aparece, e a API recusa a consulta e a marcação de notificações.
- **RN03 - ENQUANTO** houver notificações não lidas **ENTÃO** o botão mostra quantas são, com "99+" acima de 99. Sem nenhuma, não mostra número.

### Chegada
- **RN04 - QUANDO** um interesse é gravado **ENTÃO** o dono do imóvel ganha uma notificação não lida. Interesse recusado não gera notificação.
- **RN05 - QUANDO** a notificação surge com a aplicação aberta **ENTÃO** o número do botão muda em até 10 segundos, sem recarregar a página (P1).

### Lista e clique
- **RN06 - QUANDO** o proprietário clica no botão **ENTÃO** vê as 20 notificações mais recentes (P4), da mais nova para a mais antiga, com nome do candidato, tipo e bairro do imóvel, data e hora, e as não lidas em destaque. Abrir a lista não marca nada como lido.
- **RN07 - SE** não houver notificação **ENTÃO** a lista informa isso. Se a lista não puder ser carregada, ela avisa e oferece tentar de novo.
- **RN08 - QUANDO** ele clica em uma notificação **ENTÃO** a lista fecha e abre `/meus-imoveis/:id/candidatos` do imóvel dela, já com o candidato notificado. Vale também se ele já estiver nessa tela, que então é atualizada.
- **RN09 - QUANDO** a tela de candidatos de um imóvel é aberta, pela notificação ou por outro caminho, **ENTÃO** as notificações dos candidatos mostrados ficam lidas (P2). A que chegar depois continua não lida.
- **RN10 - QUANDO** uma notificação é lida **ENTÃO** ela fica lida para a conta, inclusive em outro navegador e depois de sair e entrar.

### Proteção e falhas
- **RN11 -** Um proprietário **NUNCA** vê nem marca como lida a notificação de imóvel de outro.
- **RN12 - SE** o imóvel for inativado **ENTÃO** as notificações dele continuam na lista e levam aos candidatos.
- **RN13 - SE** a verificação automática de novidades falhar **ENTÃO** a tela em uso não muda, o último número é mantido e o sistema tenta de novo.
- **RN14 - SE** a verificação automática descobrir que a sessão venceu **ENTÃO** o botão some e o cabeçalho volta a mostrar "Entrar", mas a pessoa não é tirada da tela em que está. O login é pedido na próxima ação que precise dele.
- **RN15 - QUANDO** esta feature é aplicada em um banco que já tem interesses **ENTÃO** eles aparecem na lista como notificações lidas (P3).

## Critérios de aceite

### Botão
- **CA01 (RN01, RN02): só para quem está logado**
  - **Dado** um visitante na listagem pública
  - **Quando** ele olha o cabeçalho e depois entra como Pancho
  - **Então** o botão não aparece antes do login e aparece depois, no canto superior direito, em todas as telas
- **CA02 (RN02): barreira na API**
  - **Dado** ninguém logado
  - **Quando** a API recebe a consulta e a marcação de notificações
  - **Então** recusa as duas e nada muda
- **CA03 (RN03): contador**
  - **Dado** o Pancho com 0, 3 e depois 100 notificações não lidas
  - **Quando** ele olha o botão
  - **Então** vê, nessa ordem, nenhum número, "3" e "99+"

### Chegada
- **CA04 (RN04, RN05): aviso sem recarregar**
  - **Dado** o Pancho logado, parado em qualquer tela, sem notificações não lidas
  - **Quando** um visitante envia interesse em um imóvel dele
  - **Então** em até 10 segundos o botão mostra "1", sem recarregar a página
- **CA05 (RN04): interesse recusado**
  - **Dado** um imóvel que já tem interesse de `rita@example.com`
  - **Quando** o mesmo e-mail é enviado de novo e recusado
  - **Então** nenhuma notificação é criada

### Lista e clique
- **CA06 (RN06): conteúdo e ordem**
  - **Dado** 21 notificações do Pancho, em dois imóveis, algumas lidas
  - **Quando** ele abre a lista
  - **Então** vê as 20 mais novas, da mais recente para a mais antiga, com os dados da RN06 e as não lidas em destaque, e o número do botão não muda
- **CA07 (RN07): lista vazia e falha**
  - **Dado** um proprietário sem notificações
  - **Quando** ele abre a lista, e depois a abre de novo com a API fora do ar
  - **Então** vê que não há notificações no primeiro caso, e o aviso com "Tentar de novo" no segundo
- **CA08 (RN08, RN09): clique leva aos candidatos**
  - **Dado** duas notificações não lidas do imóvel A e uma do imóvel B
  - **Quando** o Pancho clica em uma das do imóvel A
  - **Então** vai para os candidatos do imóvel A, com o mais recente no topo, e o botão passa a mostrar "1"
- **CA09 (RN08): clique a partir da própria tela**
  - **Dado** o Pancho na tela de candidatos do imóvel A
  - **Quando** chega um interesse no imóvel A e ele clica na notificação
  - **Então** o novo candidato aparece no topo da lista, sem recarregar a página
- **CA10 (RN09): leitura por outro caminho**
  - **Dado** uma notificação não lida do imóvel A
  - **Quando** o Pancho abre os candidatos do imóvel A por "Meus imóveis"
  - **Então** a notificação fica lida
- **CA11 (RN10): leitura vale para a conta**
  - **Dado** uma notificação lida
  - **Quando** o Pancho entra por outro navegador
  - **Então** ela continua lida

### Proteção e falhas
- **CA12 (RN11): notificação de outro proprietário**
  - **Dado** os proprietários A e B e um interesse em um imóvel de A
  - **Quando** B consulta as notificações e tenta marcar a de A como lida
  - **Então** não recebe a notificação de A, e ela continua não lida
- **CA13 (RN12): imóvel inativado**
  - **Dado** uma notificação de um imóvel que depois foi inativado
  - **Quando** o Pancho clica nela
  - **Então** vê os candidatos do imóvel
- **CA14 (RN13): falha passageira**
  - **Dado** o Pancho preenchendo o cadastro de um imóvel, com o botão mostrando "2"
  - **Quando** uma verificação automática falha e a seguinte funciona
  - **Então** nada preenchido se perde, nenhum erro aparece e o "2" continua até a verificação seguinte
- **CA15 (RN14): sessão vencida em segundo plano**
  - **Dado** o Pancho preenchendo o cadastro, com a sessão vencida
  - **Quando** a verificação automática é recusada pela API
  - **Então** o botão some, e a tela e o que ele preencheu continuam onde estavam
- **CA16 (RN15): interesses anteriores**
  - **Dado** um banco com interesses gravados antes desta feature
  - **Quando** ela é aplicada
  - **Então** eles aparecem na lista como lidos, e o botão não mostra número

## Restrições do projeto
- Depende da 002: proprietário, sessão, interesse e tela de candidatos.
- Nenhuma invariante da skill `aluguel` muda.

## Decisões confirmadas
Nenhuma pergunta em aberto. As quatro propostas foram aceitas pelo dono do projeto em 24/12/2026.

- [x] **P1 - "Assim que alguém se candidatar" pode ser em até 10 segundos?** Sim. A página pergunta à API de tempos em tempos, sem conexão permanente nem biblioteca nova.
- [x] **P2 - Quando a notificação vira lida?** Ao abrir os candidatos do imóvel, por qualquer caminho, e de uma vez para todos os candidatos mostrados.
- [x] **P3 - Os interesses que já estão no banco viram notificação?** Sim, já como lidas, para o botão não começar com avisos antigos.
- [x] **P4 - Quantas notificações a lista mostra?** As 20 mais recentes, lidas ou não. As mais antigas continuam na tela de candidatos de cada imóvel.
