# Spec 005: Filtros nas listagens de imóveis

Status: aprovada

> Alterada em parte pela [spec 007](../007-central-candidatos/spec.md): os candidatos têm tela própria no menu, sem o
> link de volta que mantinha os filtros (RN15 e CA18). O voltar do navegador continua mantendo.
>
> Alterada em parte pela [spec 008](../008-paginacao/spec.md): a tela informa também a página (RN12), que fica no endereço
> junto dos filtros (RN15).

## Motivação
Hoje quem procura imóvel vê todos os anúncios de uma vez e precisa ler cartão por cartão. O proprietário tem o
mesmo problema em "Meus imóveis". Esta feature deixa ver só os imóveis no lugar, no tamanho e no preço procurados.

## Escopo
1. Filtros por município, bairro, tipo, quartos, preço mínimo e preço máximo, na listagem pública (`/imoveis`) e em "Meus imóveis" (`/meus-imoveis`).
2. Quantidade de imóveis encontrados e "Limpar filtros".
3. Filtros guardados no endereço da página.

## Fora do escopo
- Busca por texto livre, por rua, por área ou por região no mapa.
- Escolher a ordem da lista e paginação.
- Salvar buscas ou avisar quando surgir um imóvel novo.

## Regras de negócio
As regras valem para as duas listagens, salvo quando citam uma delas.

### Filtros
- **RN01 - QUANDO** a pessoa abre uma listagem sem filtros **ENTÃO** vê os seis campos vazios e os mesmos imóveis de hoje.
- **RN02 - QUANDO** ela muda um filtro **ENTÃO** a lista se atualiza sozinha, sem botão de buscar e sem recarregar a página. Nos campos de preço, isso acontece meio segundo depois da última tecla.
- **RN03 - QUANDO** há mais de um filtro preenchido **ENTÃO** só aparecem os imóveis que atendem a todos, do mais recente para o mais antigo.
- **RN04 - QUANDO** ela abre o campo Município **ENTÃO** escolhe entre os que têm imóvel naquela listagem, em ordem alfabética, no formato "Cidade/UF" (P2). Cidades de mesmo nome em UFs diferentes são opções separadas.
- **RN05 - ENQUANTO** não houver município escolhido **ENTÃO** o campo Bairro fica desabilitado. Com um escolhido, ele lista os bairros desse município que têm imóvel naquela listagem.
- **RN06 - QUANDO** ela troca ou limpa o município **ENTÃO** o bairro escolhido é limpo.
- **RN07 - SE** o mesmo município ou bairro tiver sido cadastrado com acentos, maiúsculas ou espaços diferentes **ENTÃO** ele é uma opção só, que traz todos os imóveis.
- **RN08 - QUANDO** ela escolhe um tipo **ENTÃO** vê só os imóveis desse tipo: casa, apartamento, sala comercial ou terreno (P3).
- **RN09 - QUANDO** ela escolhe a quantidade de quartos, de "1+" a "4+", **ENTÃO** vê os imóveis com essa quantidade ou mais (P4). Imóvel sem quartos informados não aparece.
- **RN10 - QUANDO** ela informa preço mínimo, máximo ou os dois **ENTÃO** vê os imóveis com valor de aluguel dentro do limite, incluindo os de valor igual a ele.
- **RN11 - SE** um preço não for um valor válido, ou o mínimo for maior que o máximo, **ENTÃO** o campo mostra o motivo e a lista continua com o último resultado válido. A API também recusa esses filtros.

### Resultado
- **RN12 - QUANDO** a lista é carregada **ENTÃO** a tela informa quantos imóveis foram encontrados, inclusive para leitor de tela.
- **RN13 - ENQUANTO** houver algum filtro preenchido **ENTÃO** aparece "Limpar filtros", que limpa todos de uma vez.
- **RN14 - SE** nenhum imóvel atender aos filtros **ENTÃO** a tela diz isso e oferece "Limpar filtros". A mensagem é diferente da que aparece quando a listagem não tem nenhum imóvel.
- **RN15 - QUANDO** ela abre um imóvel e volta, recarrega a página ou envia o link a alguém **ENTÃO** os filtros continuam aplicados. Em "Meus imóveis", vale também na volta da edição e dos candidatos. Valor inválido no link é ignorado.
- **RN16 - ENQUANTO** o novo resultado não chega **ENTÃO** os cartões atuais continuam na tela. Se a consulta falhar, a tela avisa, oferece tentar de novo e mantém os filtros. Se falhar só a lista de municípios, a tela avisa e os outros filtros funcionam.
- **RN17 -** Na listagem pública, imóvel inativo **NUNCA** aparece no resultado, e o município ou bairro que só tem imóvel inativo **NUNCA** aparece nas opções.

### Posição na tela
- **RN18 - QUANDO** a tela tem 1280 px de largura ou mais **ENTÃO** os seis filtros ficam em uma linha acima dos cartões, que continuam em 4 colunas.
- **RN19 - QUANDO** a tela tem menos de 768 px **ENTÃO** os filtros ficam recolhidos em um botão "Filtros", que mostra quantos estão preenchidos. Em nenhuma largura há rolagem horizontal.

### Meus imóveis
- **RN20 - QUANDO** o proprietário filtra "Meus imóveis" **ENTÃO** o resultado e as opções de município e bairro vêm só dos imóveis dele, na situação escolhida, ativos ou inativos. Imóvel ou lugar de outro proprietário **NUNCA** aparece.
- **RN21 - QUANDO** ele alterna entre ativos e inativos **ENTÃO** os filtros preenchidos continuam, e a situação também fica guardada no endereço da página.
- **RN22 - QUANDO** ele inativa ou reativa um imóvel com filtros preenchidos **ENTÃO** o imóvel sai da lista, e a quantidade e as opções são atualizadas.

## Critérios de aceite

Os exemplos usam os 5 imóveis de exemplo da 002, todos ativos:

| Município | Bairro | Tipo | Quartos | Aluguel |
|---|---|---|---|---|
| Florianópolis/SC | Campeche | Casa | 3 | R$ 5.600,00 |
| São Paulo/SP | Bela Vista | Apartamento | 1 | R$ 1.980,00 |
| Rio de Janeiro/RJ | Copacabana | Apartamento | 2 | R$ 4.350,50 |
| Belo Horizonte/MG | Centro | Sala comercial | não informado | R$ 2.100,00 |
| Abaeté/MG | Zona Rural | Terreno | não informado | R$ 850,00 |

### Filtros
- **CA01 (RN01, RN12): sem filtros**
  - **Dado** os 5 imóveis de exemplo
  - **Quando** o visitante abre a listagem
  - **Então** vê os seis campos vazios, os 5 imóveis e "5 imóveis encontrados"
- **CA02 (RN02, RN03, RN08): filtros combinados**
  - **Dado** a listagem aberta
  - **Quando** ele escolhe Apartamento e depois "2+" quartos
  - **Então** vê os imóveis de São Paulo e do Rio de Janeiro após a primeira escolha, e só o do Rio de Janeiro após a segunda, sem recarregar a página
- **CA03 (RN04, RN05, RN06): município e bairro**
  - **Dado** dois imóveis em São Paulo/SP, um na Bela Vista e um na Lapa, e outro no Rio de Janeiro/RJ
  - **Quando** ele escolhe São Paulo/SP, depois Lapa, e então troca para Rio de Janeiro/RJ
  - **Então** o bairro só é habilitado após a primeira escolha e oferece Bela Vista e Lapa, a segunda deixa um imóvel, e a troca limpa o bairro
- **CA04 (RN04): cidades de mesmo nome**
  - **Dado** um imóvel em Bom Jesus/PI e um em Bom Jesus/RS
  - **Quando** ele escolhe Bom Jesus/PI
  - **Então** vê só o do Piauí
- **CA05 (RN07): grafias diferentes**
  - **Dado** dois imóveis no mesmo município, um no bairro "Jardim América" e outro no "jardim america"
  - **Quando** ele abre o campo Bairro e escolhe a opção
  - **Então** há uma opção só, e ela traz os dois
- **CA06 (RN09): quartos**
  - **Dado** os 5 imóveis de exemplo
  - **Quando** ele escolhe "2+"
  - **Então** vê Florianópolis e Rio de Janeiro, e não vê os que não informam quartos
- **CA07 (RN02, RN10): faixa de preço**
  - **Dado** os 5 imóveis de exemplo
  - **Quando** ele digita mínimo "1.980" e máximo "4350,50"
  - **Então** vê São Paulo, Belo Horizonte e Rio de Janeiro, e a API não é consultada a cada tecla
- **CA08 (RN11): preço inválido**
  - **Dado** a listagem com mínimo 2.000
  - **Quando** ele digita máximo "1.000" e depois "abc", e a API recebe direto um mínimo maior que o máximo
  - **Então** o campo mostra o motivo nos dois casos, a lista não muda, e a API recusa o pedido

### Resultado
- **CA09 (RN13, RN14): nenhum resultado**
  - **Dado** os 5 imóveis de exemplo
  - **Quando** ele escolhe Terreno e "1+" quartos, e depois clica em "Limpar filtros"
  - **Então** vê que nenhum imóvel atende aos filtros e, após limpar, os 5 imóveis e os campos vazios
- **CA10 (RN15): ida e volta**
  - **Dado** a listagem filtrada por Apartamento
  - **Quando** ele abre um imóvel, volta, recarrega a página e abre o mesmo link em outro navegador
  - **Então** o filtro continua aplicado nos três casos
- **CA11 (RN15): link com valor inválido**
  - **Dado** um link da listagem com um tipo que não existe e "2+" quartos
  - **Quando** ele é aberto
  - **Então** o tipo é ignorado e o filtro de quartos vale
- **CA12 (RN16): falha na consulta**
  - **Dado** a listagem filtrada por Apartamento
  - **Quando** ele muda os quartos com a API fora do ar, e tenta de novo com ela no ar
  - **Então** vê o aviso com "Tentar de novo", e depois o resultado com os dois filtros
- **CA13 (RN16): falha só na lista de municípios**
  - **Dado** a listagem aberta com a consulta de municípios falhando
  - **Quando** ele escolhe Apartamento
  - **Então** vê o aviso junto do campo Município, e o filtro de tipo funciona
- **CA14 (RN17): imóvel inativo**
  - **Dado** um município em que o único imóvel foi inativado
  - **Quando** o visitante abre o campo Município
  - **Então** ele não está nas opções

### Posição na tela
- **CA15 (RN18, RN19): computador e celular**
  - **Dado** os 5 imóveis de exemplo e o filtro Apartamento
  - **Quando** cada uma das duas listagens é aberta com 1280 px, 768 px e 375 px de largura
  - **Então** com 1280 px os filtros ficam em uma linha acima de 4 colunas, com 375 px ficam no botão "Filtros", que mostra 1, e em nenhuma há rolagem horizontal

### Meus imóveis
- **CA16 (RN20): só os próprios imóveis**
  - **Dado** o proprietário A com imóveis em São Paulo/SP e B com um no Rio de Janeiro/RJ
  - **Quando** A abre o campo Município em "Meus imóveis", e depois pede à API os seus imóveis do Rio de Janeiro/RJ
  - **Então** só São Paulo/SP está nas opções, e a API devolve uma lista vazia
- **CA17 (RN20, RN21): ativos e inativos**
  - **Dado** o Pancho com um apartamento e uma casa ativos e um apartamento inativo em outro município
  - **Quando** ele filtra por Apartamento, clica em "Inativos" e recarrega a página
  - **Então** continua nos inativos, com o filtro aplicado, e o campo Município oferece só o município do inativo
- **CA18 (RN15): volta da edição**
  - **Dado** "Meus imóveis" filtrado por Apartamento
  - **Quando** ele edita um apartamento e salva, e depois abre os candidatos e volta
  - **Então** o filtro continua aplicado nos dois casos
- **CA19 (RN22): inativar com filtro**
  - **Dado** "Meus imóveis" filtrado por um município em que ele tem um único imóvel ativo
  - **Quando** ele inativa esse imóvel
  - **Então** vê que nenhum imóvel atende aos filtros, e o município sai das opções depois de limpar

## Posição escolhida
O dono do projeto deixou a posição em aberto. Os filtros ficam **acima dos cartões**, e não em uma coluna lateral:
com 1280 px, a coluna lateral deixaria espaço para só 3 cartões por linha, e a RN17 da 002 exige 4. No celular, seis
campos abertos empurrariam os imóveis para fora da primeira tela, por isso ficam recolhidos.

## O que muda nas specs anteriores
| Na 002 | Passa a ser |
|---|---|
| "Busca, filtros e paginação" fora do escopo | Os filtros entram. Busca por texto e paginação continuam fora |
| RN16: a listagem pública mostra todos os imóveis ativos | Vale sem filtros. Com filtros, mostra os que atendem a eles, na mesma ordem |
| RN21: "Meus imóveis" mostra todos os do dono na situação escolhida | Idem |

## Restrições do projeto
- O valor do aluguel é comparado como decimal, sem passar por ponto flutuante (invariante 6 da skill `aluguel`). Nenhuma invariante muda.
- Nenhum serviço externo é usado: municípios e bairros vêm dos próprios imóveis cadastrados.
- A execução espera a 004 terminar, porque as duas mexem nos mesmos arquivos do anúncio, na API e no front.

## Limites aceitos
- Quem abre um link de "Meus imóveis" sem estar logado entra e vê a lista sem os filtros, porque o login de hoje não guarda a tela pedida.
- Um lugar escrito com erro no cadastro, como "Sao Paullo", aparece como opção separada. Só acentos, maiúsculas e espaços são ignorados (RN07).

## Decisões confirmadas
Nenhuma pergunta em aberto. Respondidas pelo dono do projeto em 25/12/2026.

- [x] **P1 - Em quais listagens entram os filtros?** Nas duas: a pública e "Meus imóveis".
- [x] **P2 - Município e bairro são escolhidos em uma lista, só com os lugares que têm imóvel?** Sim. Em "Meus imóveis", são os lugares dos imóveis do dono na situação escolhida.
- [x] **P3 - Dá para escolher mais de um tipo ao mesmo tempo?** Não. Um tipo, ou todos.
- [x] **P4 - Escolher 2 quartos traz só os de 2 ou os de 2 ou mais?** 2 ou mais.
