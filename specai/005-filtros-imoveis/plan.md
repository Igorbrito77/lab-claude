# Plano 005: Filtros nas listagens de imóveis

Status: aprovado
Spec: `specai/005-filtros-imoveis/spec.md`

## Antes de começar
- **A 004 precisa estar concluída e commitada.** Ela está sendo feita nesta mesma pasta e altera arquivos que a 005 também altera: o módulo de anúncio, a tela do imóvel e o formulário. A branch `feature/005-filtros-imoveis` sai do commit dela.
- Nenhuma variável nova no `.env`, nenhuma dependência nova e nenhum container para recriar.

## Impacto

### Banco
Nenhuma mudança e nenhuma migration (D2).

### API
```graphql
# Sem login
anuncios(filtros: FiltrosImovelInput): [Anuncio!]!
municipiosAnunciados: [Municipio!]!                       # só de imóveis ativos

# Só o proprietário logado, e só os imóveis dele
meusImoveis(situacao: SituacaoImovel! = ATIVO, filtros: FiltrosImovelInput): [Imovel!]!
meusMunicipios(situacao: SituacaoImovel! = ATIVO): [Municipio!]!

input FiltrosImovelInput {      # todos opcionais; vale o que atende a todos
  cidade: String                # exige uf
  uf: String                    # exige cidade
  bairro: String                # exige cidade e uf
  tipo: TipoImovel
  quartosMinimo: Int            # zero ou mais
  precoMinimo: String           # decimal em texto, com ponto: "1234.10"
  precoMaximo: String           # não pode ser menor que o mínimo
}

type Municipio {
  cidade: String!
  uf: String!
  bairros: [String!]!           # em ordem alfabética
}
```
`filtros` é opcional, então a tela atual continua funcionando entre a fase 1 e a fase 2. Filtro inválido usa o `DADOS_INVALIDOS` que já existe, com o campo recusado. Nenhum código de erro novo.

### Front
| Onde | Mudança |
|---|---|
| `/imoveis` e `/meus-imoveis` | Filtros acima dos cartões, quantidade encontrada e "Limpar filtros" |
| Endereço das duas telas | `cidade`, `uf`, `bairro`, `tipo`, `quartos`, `precoMinimo` e `precoMaximo`; em "Meus imóveis", também `situacao` |
| Tela do imóvel, edição e candidatos | Os links de volta mantêm os filtros |

Nenhuma rota nova.

### Invariantes tocadas (skill `aluguel`)
- **6 (dinheiro):** os preços vão como texto e são comparados pelo Postgres como `numeric`. A conferência de mínimo e máximo é feita em centavos inteiros, sem ponto flutuante.
- **1 a 5:** não são tocadas. Filtrar não grava nada.

## Decisões técnicas
- **D1 - Quem filtra é a API.** Filtrar no navegador seria menos código, porque hoje a lista vem inteira. Mas a comparação de preço ficaria na tela, a RN11 pede a recusa na API, e tudo teria de ser refeito quando houver paginação.
- **D2 - A comparação sem acentos é feita na API, e não no banco.** Ela lê os lugares distintos da listagem, compara com a mesma função que já detecta endereço repetido e busca pelas grafias encontradas. Assim não é preciso extensão no Postgres nem coluna nova. Custo: uma consulta a mais quando há filtro de município, irrelevante neste volume.
- **D3 - Entre grafias diferentes do mesmo lugar, a opção mostra a do imóvel mais recente.**
- **D4 - O endereço da página é a fonte dos filtros.** O campo muda o endereço, e a lista lê dele. Recarregar, voltar e enviar o link funcionam sem código próprio. Cada mudança substitui a entrada no histórico, para o "voltar" do navegador sair da lista em vez de desfazer filtro por filtro.
- **D5 - Os links de volta repassam os filtros pelo endereço.** Vale para a tela do imóvel, a edição e os candidatos. O cartão de "Meus imóveis" que abre a tela pública não repassa, porque a volta dela é para a listagem pública. "Cadastrar imóvel" também não, para o imóvel novo aparecer no topo. Limite: o link de um imóvel copiado do navegador leva junto os filtros de quem copiou.
- **D6 - O texto dos preços fica no componente até ser válido.** A espera de meio segundo é a do próprio Signal Forms (`debounce`). Escolher outro filtro durante a espera não pode apagar o que está sendo digitado, e isso tem teste. No link, se o mínimo for maior que o máximo, os dois são ignorados.
- **D7 - Os quatro campos de escolha são `<select>` do navegador.** O `Combobox` da 002 aceita texto livre, e aqui só vale o que está na lista. No celular, o `<select>` abre o seletor do próprio aparelho. Se o lugar do link não estiver mais nas opções, ele entra como opção extra, para o filtro ativo continuar visível.
- **D8 - Os cartões ficam na tela só quando muda um filtro.** Ao trocar entre ativos e inativos continua o "Carregando imóveis...", para as ações de um ativo não aparecerem na lista de inativos.
- **D9 - Um componente de filtros para as duas telas.** Ele recebe os filtros e os municípios e avisa o que mudou. Quem consulta a API é cada listagem.
- **D10 - A posição é só CSS.** Seis colunas a partir de 1280 px, três de 768 a 1279 px, e recolhido em um botão abaixo disso.

## Fases

### Fase 1: Filtros na API
> Atende: RN03, RN04, RN05 (opções), RN07, RN08, RN09, RN10, RN11 (API), RN17, RN20

- [x] `api/src/comum/texto.ts`: `normalizar` sai de `endereco-chave.ts` sem mudar, porque as chaves já gravadas dependem dela
- [x] `api/src/comum/decimal.ts`: decimal em texto para centavos inteiros, com teste
- [x] `api/src/imovel/dto/filtros-imovel.input.ts`: o input e as regras entre campos, com teste
- [x] `api/src/imovel/municipio.model.ts` e `filtro.service.ts`: lista os municípios e monta o filtro da consulta (D2, D3), sempre dentro de um escopo recebido: ativos, ou dono e situação
- [x] `imovel/` e `anuncio/`: `filtros` nas duas consultas, e `meusMunicipios` e `municipiosAnunciados`. O filtro nunca substitui o dono nem o "ativo" da consulta
- [x] Testes e2e em `api/test/filtros.e2e-spec.ts`: CA04, CA05, CA06, CA14 e CA16, e a parte de API de CA02, CA03, CA07, CA08 e CA17
- [x] `api/test/sessao.e2e-spec.ts`: as duas consultas novas entram nas listas de públicas e de restritas
- [x] `api/schema.gql`: gerado, só para conferência
- [x] `./scripts/check.sh api` verde

### Fase 2: Filtros na listagem pública
> Atende: RN01, RN02, RN05, RN06, RN11 (tela), RN12, RN13, RN14, RN15, RN16, RN18, RN19

- [x] `web/src/app/comum/filtros/filtros-da-url.ts`: lê e escreve os filtros no endereço, ignorando valor inválido (D4), com teste
- [x] `web/src/app/comum/filtros/filtros-imoveis.ts`: o componente, com os seis campos (a conversão do texto fica em `campos-dos-filtros.ts`), os motivos de recusa, o botão "Filtros" do celular e "Limpar filtros" (D6, D7, D10)
- [x] `web/src/app/comum/formato.ts`: comparação de decimais em centavos inteiros, com teste
- [x] `web/src/app/anuncios/`: consulta com filtros, consulta de municípios, quantidade, lista vazia com e sem filtros, e cartões mantidos durante a troca (D8), em `comum/manter-enquanto-carrega.ts`
- [x] `cartao-imovel` e `detalhe-anuncio`: ida e volta com os filtros (D5)
- [x] Testes: CA01, CA02, CA03, CA07, CA08, CA09, CA10, CA11, CA12 e CA13; e a digitação do preço que não se perde (D6)
- [x] `./scripts/check.sh web` verde

### Fase 3: Filtros em "Meus imóveis"
> Atende: RN12, RN13, RN14, RN15, RN16, RN20, RN21, RN22

- [x] `web/src/app/imoveis/`: consulta com filtros, `meusMunicipios`, e a situação lida do endereço (RN21)
- [x] `imoveis/lista/`: componente de filtros abaixo de "Ativos" e "Inativos"; quantidade; lista vazia com filtros diferente de "Nenhum imóvel ativo"; municípios recarregados depois de inativar ou reativar
- [x] `imoveis/formulario/` e `imoveis/candidatos/`: salvar, cancelar e voltar mantêm os filtros (D5)
- [x] Testes: CA17, CA18 e CA19. Os testes atuais da lista passam a responder também à consulta de municípios, e o que eles conferem não muda
- [x] `./scripts/check.sh web` verde

### Fase 4: Conferência final
> Atende: o fluxo completo

- [x] No navegador, em um ambiente separado do seu, para não inativar nem alterar os seus imóveis: CA02, CA07, CA10, CA17 e CA18
- [x] CA15 nas duas listagens, com capturas em 1280 px, 768 px e 375 px
- [x] Só com o teclado, preencher e limpar os filtros
- [x] `specai/002-anuncio-imoveis/spec.md`: aviso no topo de que a 005 mudou a RN16 e a RN21
- [x] `README.md`: filtros na lista de features
- [x] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | API | Tela |
|---|---|---|
| CA01, CA09, CA11, CA12, CA13 | | fase 2 |
| CA02, CA03, CA07, CA08 | fase 1 | fase 2; CA02 e CA07 também no navegador |
| CA04, CA05, CA06, CA14, CA16 | fase 1 | |
| CA10 | | fase 2, e no navegador na fase 4 |
| CA15 | | fase 4, no navegador, porque depende de layout |
| CA17 | fase 1 | fase 3, e no navegador na fase 4 |
| CA18 | | fase 3, e no navegador na fase 4 |
| CA19 | | fase 3 |

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: argumento de resolver com `| null` faz o `ValidationPipe` ignorar o input em silêncio, recurso do Angular que mantém o erro enquanto recarrega, filtros no endereço da página como fonte única (D4), comparação sem acentos na API (D2) e consulta nova que precisa entrar nas listas do `sessao.e2e-spec.ts`.

Ressalvas aceitas:
-
