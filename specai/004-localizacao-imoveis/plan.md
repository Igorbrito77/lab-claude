# Plano 004: Localização dos imóveis

Status: em planejamento
Spec: `specai/004-localizacao-imoveis/spec.md`

## Antes de começar
- **A 003 precisa estar commitada.** Ela ainda tem mudanças soltas nesta pasta, algumas em arquivos que a 004 também altera (`api/schema.gql` e `README.md`). A branch `feature/004-localizacao-imoveis` sai do commit dela.
- **A fase 1 torna públicos a rua e o número** de todos os imóveis ativos, inclusive os já cadastrados.
- **A fase 3 pede `docker compose up -d`**, para o container `web` receber a chave. Quem roda é você, porque são os seus containers.

## Impacto
- **Banco:** nenhuma mudança e nenhuma migration.
- **API:** o tipo `Anuncio` ganha `logradouro` e `numero`. `cep` e `complemento` continuam fora dele.
- **Front:** o formulário do imóvel e a tela do imóvel. Nenhuma rota nova.
- **Dependências:** nenhuma nova.
- **Invariantes tocadas (skill `aluguel`):** nenhuma. Da skill `backend`, a 6 ganha uma exceção autorizada: a chave do mapa é opcional.

### Infraestrutura
| Arquivo | Mudança |
|---|---|
| `docker-compose.yml` | `CHAVE_GOOGLE_MAPS: ${CHAVE_GOOGLE_MAPS:-}` no serviço `web` |
| `.env.example` | A variável, vazia, com o endereço para criar a chave |
| `web/package.json` | `start` passa a chave com `ng serve --define` (D1) |
| `web/angular.json` | Valor vazio como padrão, usado no build e nos testes |

### Serviços externos
Os dois são chamados direto do navegador.

| Serviço | Pedido | O que vai |
|---|---|---|
| ViaCEP | `GET https://viacep.com.br/ws/{cep}/json/` | CEP |
| Google Geocoding v4 | `GET https://geocode.googleapis.com/v4/geocode/address`, com os campos separados | Logradouro com número, bairro, cidade e UF. No cadastro, também o CEP |
| Google Maps JavaScript | Script carregado uma vez por página | A posição a mostrar |

## Decisões técnicas
- **D1 - A chave chega ao front pelo `--define` do `ng serve`.** Ele troca uma constante no código ao compilar. Testado em 25/12/2026, com chave e sem chave. Trocar a chave exige recriar o `web`. A alternativa era uma consulta na API, que criaria uma operação só para isso.
- **D2 - A busca por CEP nasce da digitação, e não do valor do campo.** Assim, abrir a edição não dispara nada (RN05). Cada CEP novo cancela o anterior (RN08).
- **D3 - Os campos são preenchidos de uma vez,** depois que chegam o endereço e a lista de cidades da UF. Preencher antes deixaria a cidade em erro por um instante. Se o IBGE falhar, vale o nome que o ViaCEP mandou, como já é no texto livre.
- **D4 - O formulário lembra o que veio do último CEP.** Se o próximo não trouxer rua ou bairro, ele limpa o campo só se o valor ainda for o que o CEP preencheu (RN03).
- **D5 - O resultado do Google é conferido antes de aparecer,** nesta ordem:
  1. Endereço completo. Se cidade e UF batem e a rua é a mesma: com o número, marcador; sem o número, enquadra a rua.
  2. Se veio o bairro ou a cidade, enquadra o que veio.
  3. Se veio outra rua ou uma loja, busca só bairro, cidade e UF; se também não servir, só cidade e UF.
  4. Nada na cidade informada: endereço não encontrado.
- **D6 - A comparação de ruas é exata,** sem diferenciar acentos, maiúsculas e abreviações comuns ("Av.", "R.", "Dr."). Por semelhança, "Avenida Paulista" casaria com "Rua Nazaré Paulista". Limite: uma rua escrita de outro jeito fica sem marcador. É melhor que marcar a casa errada.
- **D7 - Primeiro localiza, depois abre o mapa.** Se a busca falhar, nenhum mapa é gasto. Cada tela usa um mapa só, que muda de lugar quando o endereço muda. Endereços e CEPs já buscados ficam na memória da página.
- **D8 - O mapa é um componente único,** usado nas duas telas. Ele recebe o endereço e cuida de carregar, marcar, avisar e falhar. A espera de 1 segundo fica no formulário, porque a tela do imóvel não precisa dela.
- **D9 - Cinco sinais levam a "Mapa indisponível no momento":** chave vazia, script que não carrega, aviso de chave recusada (`gm_authFailure`), erro na busca de endereço e mapa que não desenha em 10 segundos. O último existe porque ainda não se sabe como o Google responde ao fim do limite diário.
- **D10 - O tipo das funções do Google é declarado à mão,** só com o que é usado, umas 20 linhas. O pacote oficial de tipos seria uma dependência a mais para isso.
- **D11 - A posição nas telas é só CSS.** O mapa existe uma vez no HTML, porque dois mapas gastariam dois pedidos.

## Fases

### Fase 1: Rua e número na tela do imóvel
> Atende: RN16 (endereço), RN17

- [ ] `api/src/anuncio/anuncio.model.ts`: `logradouro` e `numero` entram nos campos públicos; o comentário passa a citar a RN17 da 004
- [ ] `api/test/anuncio.e2e-spec.ts`: CA16 na API. O teste do CA21 da 002 deixa de proibir logradouro e número e continua proibindo complemento e CEP
- [ ] `api/schema.gql`: gerado, só para conferência
- [ ] `web/src/app/anuncios/`: a consulta do imóvel aberto pede os dois campos, e a tela mostra "Rua, número" acima do bairro. A consulta da listagem não muda
- [ ] Testes: CA16 na tela, e cartão da listagem sem rua
- [ ] `specai/002-anuncio-imoveis/spec.md`: aviso no topo de que a 004 mudou a RN20, o CA21 e a P3
- [ ] `./scripts/check.sh` verde

### Fase 2: Endereço pelo CEP
> Atende: RN01, RN02, RN03, RN04, RN05, RN06, RN07, RN08, RN19 (CEP)

- [ ] `web/src/app/comum/cep.service.ts`: consulta ao ViaCEP, com limite de 5 segundos, distinguindo CEP inexistente de falha
- [ ] `web/src/app/imoveis/formulario/`: busca ao completar o CEP, preenchimento (D2, D3 e D4) e os avisos "Buscando endereço...", "CEP não encontrado" e "Não foi possível buscar o CEP" junto do campo
- [ ] Testes: CA01 a CA09, e a parte do ViaCEP no CA19
- [ ] `./scripts/check.sh web` verde

### Fase 3: Chave, localização e componente do mapa
> Atende: RN12, RN13, RN14, RN18, RN19 (Google), RN20

- [ ] Infraestrutura da tabela acima
- [ ] `web/src/app/comum/mapa/comparar-rua.ts`: comparação da D6
- [ ] `web/src/app/comum/mapa/localizacao.service.ts`: busca e conferência da D5
- [ ] `web/src/app/comum/mapa/google-maps.ts`: carrega o script e avisa quando a chave é recusada
- [ ] `web/src/app/comum/mapa/mapa.ts`: o componente, com carregando, marcador, aproximado, não encontrado e indisponível
- [ ] Testes, com o Google simulado: CA13, CA17, os cinco sinais da D9 e a parte do Google no CA19. As respostas simuladas copiam as reais, colhidas nos testes da spec
- [ ] `./scripts/check.sh web` verde

### Fase 4: Mapa nas duas telas
> Atende: RN09, RN10, RN11, RN15, RN16 (mapa)

- [ ] `web/src/app/imoveis/formulario/`: mapa à direita a partir de 1280 px e abaixo dos campos de endereço antes disso; espera de 1 segundo; texto de "Preencha o endereço" enquanto faltar UF ou cidade
- [ ] `web/src/app/anuncios/detalhe/`: mapa abaixo da galeria com duas colunas, e depois do "Alugar" com uma
- [ ] Testes: CA11, CA12, CA14, CA16 com marcador e CA18 sem chave
- [ ] `./scripts/check.sh web` verde

### Fase 5: Conferência final
> Atende: o fluxo completo, com os serviços reais

- [ ] No navegador, em um ambiente separado do seu: CA01, CA10, CA12, CA15, CA16 e CA17, em 1280 px e 375 px, gastando no máximo 30 pedidos de cada API
- [ ] CA18 com chave vazia e com chave inválida: cadastrar e enviar interesse continuam funcionando
- [ ] `README.md`: a variável `CHAVE_GOOGLE_MAPS`, onde criar a chave e o limite de 100 pedidos por dia
- [ ] `./scripts/check.sh` completo verde
- [ ] **Você decide:** CA18 com o limite diário esgotado. Provar isso de verdade gasta os 100 pedidos e deixa você sem mapa até o dia seguinte. Sem esse teste, a proteção é a D9

## Onde cada critério é provado
| Critério | Fase | Como |
|---|---|---|
| CA01 a CA09 | 2 | teste automático; CA01 também no navegador |
| CA10, CA15 | 5 | navegador, porque depende de layout |
| CA11, CA12, CA14 | 4 | teste automático; CA12 também no navegador |
| CA13, CA17 | 3 | teste automático; CA17 também no navegador |
| CA16 | 1 e 4 | teste automático na API e na tela, e navegador |
| CA18 | 3, 4 e 5 | teste automático e navegador; o limite diário depende da sua decisão |
| CA19 | 2 e 3 | teste automático |

Os 5 imóveis de exemplo têm ruas fictícias, então aparecem com "Localização aproximada", sem marcador. Para ver o marcador na conferência, será cadastrado um imóvel com um endereço público conhecido.

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: exceção da chave opcional na invariante 6 da skill `backend`, `--define` para levar configuração ao front e a conferência do que o Google devolve.

Ressalvas aceitas:
-
