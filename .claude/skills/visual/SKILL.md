---
name: visual
description: >-
  Padrão visual das telas em `web/`: cores, botões, cartões, formulários, abertura de página, larguras,
  textos de interface e foco. Use junto com a `frontend` ao criar tela ou componente, ao mexer em
  `.scss` ou na aparência de um template, e ao revisar layout. NÃO use para estrutura de código, consulta
  ou teste (→ frontend) nem para regra de negócio (→ aluguel).
---

# Padrão visual

A fonte da verdade é `web/src/styles.scss`: esta skill diz quando usar cada coisa, e o valor está lá.
Exemplos vivos, para abrir antes de desenhar algo parecido:

| Vai fazer | Siga |
|---|---|
| Listagem | `web/src/app/imoveis/lista/` |
| Tela de um item | `web/src/app/anuncios/detalhe/` |
| Formulário | `web/src/app/imoveis/formulario/` |
| Tela de acesso, sem cabeçalho | `web/src/app/sessao/entrar/` |

## Identidade
Fundo quase branco e quente, blocos brancos e laranja só no que importa: ação principal, link, página
atual e preço. A foto em laranja aparece apenas na abertura das listagens e nas telas de acesso.

## Cores e sombras
| Token | Para |
|---|---|
| `--texto`, `--texto-suave` | Texto; informação de apoio |
| `--fundo`, `--apagado` | Página; campo desabilitado ou área ainda sem conteúdo |
| `--borda` | Contorno e divisória |
| `--principal`, `--principal-forte` | Laranja da marca; o mesmo com o mouse em cima |
| `--principal-suave` | Fundo de ícone, da inicial do nome e de item de lista com o mouse em cima |
| `--perigo` | Erro e ação destrutiva |
| `--foco` | Contorno de foco |
| `--sombra`, `--sombra-forte` | Cartão parado; cartão com o mouse em cima e o que flutua sobre a página |

## Peças prontas
Procure aqui antes de criar outra.

| Peça | Uso |
|---|---|
| `.botao` | Toda ação, em `<button>` ou `<a>`. Sozinho, é o secundário |
| `.botao.principal` | A ação que a tela espera |
| `.botao.perigo` | Só o "Confirmar" de uma ação destrutiva |
| `.topo` | Abertura de listagem: um `<div>` com `h1` e frase curta, depois os controles |
| `.cartoes` | Grade de cartões. Ligue `aria-busy` ao carregamento |
| `.vazio` | Lista sem nada para mostrar |
| `.erro`, `.mensagem` | Texto de erro; aviso que some quando está vazio |
| `app-campo` | Rótulo, campo, "(opcional)" e erro. Todo campo de formulário usa |
| `app-combobox` | Lista longa em que a pessoa digita para achar |
| `app-cartao-imovel` | Imóvel em qualquer grade. As ações entram como conteúdo |
| `app-retrato` | Foto redonda de uma pessoa ou a inicial do nome. O tamanho vem de `--tamanho` |
| `.filtros` | Painel de filtros de listagem, com `.rotulo` em cada campo. Após o `.topo`, fica metade sobre a foto |
| `.resumo` | Quantidade e "Limpar filtros". Irmão logo depois do `.filtros`: o estilo depende disso |
| `.etiqueta` | Marca curta de estado, como "Inativo". Com `.nova`, o que a pessoa ainda não viu |
| `app-paginacao` | Controles de página, abaixo da lista. Só avisa a escolhida: quem guarda e consulta é a tela |
| `levarAte` (`comum/levar-ate.ts`) | Ao mudar de página, leva tela e foco ao texto do `.resumo`, com `tabindex="-1"` |
| `descreverPosicao` (`comum/paginacao/pagina.ts`) | " · página 2 de 3" depois da quantidade |
| `botao-de-icone` (`comum/_botao-de-icone.scss`) | Mixin do botão redondo do cabeçalho, só com ícone |
| `app-contador` | Quantidade em vermelho no canto desse botão, "99+" acima de 99. Repita o número no `aria-label` |

## Medidas
- Conteúdo com no máximo `70rem`, que o `<main>` já garante. Formulário e texto corrido, `48rem`.
- Cantos: `6px` em botão e campo, `0.75rem` em bloco com contorno, `0.9rem` em cartão com sombra, `1rem`
  em foto grande e etiqueta.
- Texto: `1rem` no geral, `0.875rem` no apoio, peso `600` em rótulo. Prefira esses a um
  tamanho intermediário.
- Largura de corte: `48rem` separa o celular, e `80rem` libera o layout largo. Outra, só se o conteúdo pedir.

## Textos de interface
- Botão é verbo: "Cadastrar imóvel". Durante o envio, vira "Salvando..." e fica desabilitado.
- Carregando: "Carregando imóveis...". Falha: "Não foi possível carregar os imóveis.", com "Tentar de novo".
- Lista vazia diz o próximo passo, se houver um.
- Ação destrutiva pergunta no próprio lugar, sem janela: "Inativar este imóvel?", "Confirmar" e "Cancelar".
- Tela interna começa com o link "Voltar para ..." acima do `h1`. Em formulário, quem volta é o "Cancelar".

## Invariantes
1. Cor e sombra SEMPRE por token. Escritos direto, só `#fff` e preto ou branco translúcido sobre foto.
   Faltou um tom? Crie o token em `styles.scss`, com o papel no nome, e não a cor.
2. No máximo um `.principal` visível por vez na tela.
3. Laranja NUNCA indica erro nem perigo, e `--perigo` NUNCA é enfeite.
4. O contorno de foco NUNCA é removido sem outro no lugar. Sobre a foto em laranja, ele é branco.
5. Texto comum tem contraste de 4,5:1 ou mais. Sobre foto, multiplique pelo laranja, como o `.topo`.
6. Ícone é SVG no template, com `viewBox="0 0 24 24"`, cor em `currentcolor`, token ou `#fff`, e
   `aria-hidden="true"`. Botão só com ícone tem `aria-label`.
7. Nenhuma tela rola na horizontal de 320 px para cima.
8. Animação que move algo é desligada em `prefers-reduced-motion`.

## Antes de entregar
O `check.sh` não vê aparência: os testes rodam em jsdom, que não calcula layout. Abra
`http://localhost:4300` e confira:
- 1280 px e 375 px, com e sem login se o cabeçalho ou as ações mudam;
- carregando, vazio, erro e sucesso, e um texto bem mais longo que o do exemplo;
- a tela inteira só com Tab: ordem, contorno de foco e nada inalcançável.

## Armadilhas
1. No `.topo`, o primeiro filho ocupa a sobra da linha. Sem o `<div>` em volta, `h1` e frase viram colunas.
2. Faixa de ponta a ponta usa `50vw`, que inclui a barra de rolagem. Quem corta a sobra é o
   `overflow-x: clip` de `app.scss`. Não troque por `hidden`: o cabeçalho deixa de ficar fixo.
3. No cartão de imóvel, a área de clique da foto cobre tudo. Botão ou link novo entra como conteúdo do
   `app-cartao-imovel`, que fica acima dela; em outro ponto do cartão, não recebe o clique.
4. Componente com `z-index` próprio precisa de `isolation: isolate`. Sem isso, no celular ele passa por
   cima da lista de notificações.
5. Para mudar o fundo de um `<select>`, use `background-color`. Com `background`, a seta some.
6. Tela sem cabeçalho não basta existir: inclua o seletor dela no `:host:has(...)` de `app.scss`.
7. Botão ou link que some depois do clique, como "Limpar filtros" ou "Tentar de novo", leva o foco junto; o
   que fica desabilitado, como "Próxima" na última página, também o perde. Mova o foco para um texto
   que fica, com `tabindex="-1"` (`web/src/app/candidatos/candidatos.ts`).
8. Item novo no menu muda a conta de larguras do cabeçalho em `app.scss`. Confira também 320, 768 e 960 px.
9. O `.filtros` em grade alinha os campos pela base. Aviso de falha dentro dele ganha linha própria, senão os
   desalinha (`.falha`, em `web/src/app/candidatos/candidatos.scss`).
