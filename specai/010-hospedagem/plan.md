# Plano 010: Hospedagem gratuita com Render e Neon

Status: aprovado
Spec: `specai/010-hospedagem/spec.md`

## Antes de começar
- **A 008 precisa estar na `main`.** Branch `feature/010-hospedagem`, a partir dela. Nenhuma fase depende da 009, mas as duas mexem em `app.html`, `app.scss`, no login e no cadastro: execute uma depois da outra, e não juntas.
- As fases 1 a 4 rodam só na máquina local, sem conta em nenhum serviço. A fase 5 precisa das contas e de um envio seu para a `main`.
- Uma dependência nova na API: `@aws-sdk/client-s3` (D8). Nenhuma no front.
- Nenhuma variável nova no `.env` do ambiente local.
- As 12 cópias das fotos de exemplo em `api/arquivos/fotos` estão no git, apesar de a pasta estar no `.gitignore`. Saem do git na fase 1, sem apagar do disco.

## Impacto

### Banco
Nada muda, e não há migration.

### API
Nenhuma consulta ou mutation muda. São dois códigos de erro novos:

| Código | Status | Quando |
|---|---|---|
| `MUITAS_TENTATIVAS` | 429 | Passou de um limite da RN14 ou da RN15. A mensagem diz para esperar |
| `FOTO_INDISPONIVEL` | 503 | O Neon não respondeu ao guardar ou abrir uma foto |

As telas já mostram a mensagem de qualquer recusa da API e mantêm o que foi preenchido, então os formulários não mudam.

### Front
| Onde | Mudança |
|---|---|
| Todas as telas, inclusive login e cadastro | Aviso de demonstração no topo, só na imagem de produção |

### Variáveis do site publicado
| Variável | De onde vem |
|---|---|
| `DATABASE_URL` | Neon, conexão direta (D16) |
| `SENHA_PANCHO` | Você escolhe. O valor do `.env.example` é recusado |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Neon, com os mesmos nomes que o painel mostra |
| `FOTOS_BUCKET` | O nome do espaço de fotos criado no Neon |

`NODE_ENV` já vem na imagem, porque o Render não o define para Docker. `PORT` e `RENDER` são definidos por ele.

### Volume e limites
| O que cresce | Limite |
|---|---|
| Fotos no Neon | 60 por hora por conta, até 5 MB cada. As abandonadas saem em 24 horas, como hoje |
| Contas e interesses | 5 e 10 por hora por origem |
| Contadores na memória | 10 mil origens. Passando disso, sai a mais antiga |

### Invariantes tocadas
- **`aluguel`:** nenhuma.
- **`backend` 6 (segredo):** os valores do site ficam só no painel do Render. O `render.yaml` traz os nomes, sem valor.
- **`backend` 12 (transação):** a carga inicial grava fotos dentro da transação, e isso vira chamada de rede. É corrigido na fase 2 (D9).

## O que foi testado para este plano
Em 25/12/2026, com um rascunho da imagem em containers temporários e o servidor limitado a 0,1 CPU e 512 MB, como no Render gratuito. O banco era local, então a rede até o Neon não está na conta.

| Teste | Resultado |
|---|---|
| Montar a imagem | 55 s e 512 MB |
| Primeira subida, com os dados de exemplo | 22 s. O Render espera até 15 minutos ao publicar |
| Subidas seguintes, como ao acordar | 14 s. Guardar o código já compilado do Node não melhorou |
| Login | 2 s. Com 8 ao mesmo tempo, de 9 a 18 s e 199 MB de memória |
| Banco derruba as conexões, como ao dormir | A consulta seguinte funcionou. Paradas, as conexões fecham em 12 s ou menos |
| Front e API no mesmo endereço | Links diretos abrem o front. Foto e arquivo que não existem recebem 404 |
| Imagem sem ajuste nenhum | Não sobe: tenta gravar o `schema.gql` em pasta sem permissão |
| Erro inesperado | A resposta traz o nome da tabela, e o log, os valores da consulta |
| 20 interesses em uma requisição | Os 20 são gravados |

## Decisões técnicas

### Imagem
- **D1 - Uma imagem só, em que o Nest entrega o front já compilado.** Navegação do navegador recebe o `index.html`; `/graphql` e `/fotos` seguem para a API. Usa o que o Nest já traz, sem biblioteca. Arquivo com código no nome fica no cache do navegador por um ano, e o `index.html` é sempre conferido.
- **D2 - `main.ts` e testes usam a mesma função de configuração.** Sem isso, cookie, cabeçalhos e entrega do front só seriam testados à mão.
- **D3 - A configuração é conferida antes de tudo (RN04).** Uma função lista todas as variáveis que faltam de uma vez, só pelo nome. Em produção, ela exige a pasta de fotos ou o Neon: cair na pasta por esquecimento perderia as fotos na primeira vez que o servidor dormisse.
- **D4 - Em produção, o esquema do GraphQL é gerado em memória.** O arquivo `schema.gql` continua sendo gerado só no ambiente local.
- **D5 - A porta só abre depois das migrations e da carga inicial, como hoje.** É esse o sinal que o Render espera para trocar de versão (RN02). Não há rota de saúde: uma que consultasse o banco o manteria acordado e gastaria as horas do mês.
- **D6 - O aviso de demonstração entra na compilação, como a chave do mapa.** Vem desligado no `angular.json`, e só o Dockerfile liga. Conferido: ligar um valor pela linha de comando não apaga o outro.
- **D7 - `render.yaml` descreve o serviço.** Plano gratuito, Virgínia, `main` e publicação a cada envio ficam no repositório. No painel sobram só os segredos.

### Fotos
- **D8 - Pasta local e Neon atrás da mesma interface, com o cliente oficial da AWS.** São três operações: guardar, abrir e apagar.

  | Cliente | A favor | Contra |
  |---|---|---|
  | **`@aws-sdk/client-s3`** | É o que o Neon documenta, e tem versão nova toda semana | 22 MB em disco e uns 22 MB de memória |
  | `aws4fetch` | 96 KB, sem dependência | Última versão em 2024, e o Neon não o cita |

  Os dois funcionaram contra um servidor S3 de teste. Com pico de 199 MB em 512, cabe o oficial.
- **D9 - Rede sempre fora da transação.** A carga inicial envia as fotos do proprietário antes e só então abre a transação. Se ela falhar, apaga as que enviou. No envio comum, o arquivo continua indo antes da linha no banco.
- **D10 - Neon sem resposta vira `FOTO_INDISPONIVEL`, depois de no máximo 10 segundos.** Falha ao apagar uma foto abandonada só vai para o log, sem impedir o envio de quem está usando.

### Proteção
- **D11 - Os limites são contados na memória da API.** A 009 conta mensagens no banco porque elas já estão lá. Senha errada não fica gravada em lugar nenhum: contar no banco exigiria tabela nova e uma gravação por tentativa. O plano gratuito tem um servidor só, e a spec aceita que o reinício zere a conta.
- **D12 - A tentativa conta antes de conferir a senha, e é devolvida se ela estiver certa.** Contar depois deixaria passar várias ao mesmo tempo. Cadastro e interesse contam toda tentativa com dados válidos, mesmo a recusada por e-mail repetido, porque ela custa o mesmo ao servidor. A conta é feita na operação, e não na requisição, o que cumpre a RN16.
- **D13 - A origem vem do cabeçalho `CF-Connecting-IP`, só no Render.** O mais usado, `X-Forwarded-For`, pode ser forjado: há relato de alguém que mudou o próprio IP assim no Render. O Render não documenta nenhum dos dois, então a fase 5 confere com um cabeçalho falso antes de o site ser divulgado. Em IPv6, conta o bloco `/64`, porque uma pessoa só tem bilhões de endereços.
- **D14 - Erro sem código conhecido vira "Erro inesperado. Tente de novo."** As recusas que as telas leem continuam iguais, o que já foi testado. A API também deixa de sugerir nomes de campos, e o log guarda a consulta sem os valores, que incluem e-mail e telefone.
- **D15 - `Secure` no cookie sempre que for a imagem de produção.** Em `http://localhost`, Chrome e Firefox aceitam; o Safari não.

### Banco e servidor que dorme
- **D16 - Conexão direta com o Neon, e não pelo agrupador**, que não serve para migrations. O endereço usa `sslmode=verify-full`, que confere o certificado. Conectar tem prazo de 10 segundos, para a tela falhar em vez de esperar sem fim.
- **D17 - O front já trata resposta que não veio da API como falha e mantém o formulário.** A fase 4 prova isso com a tela de espera do Render. Falta saber se o envio de um formulário acorda o servidor: há relato de que só uma leitura (GET) acorda. Se a fase 5 confirmar, o front passa a fazer uma leitura simples quando uma chamada falhar sem código da API.
- **D18 - O tempo de acordar é medido no site.** Há relatos de que o Render desiste perto de 30 segundos, número que ele não documenta. A medição local deu 14. Se no site passar de 25, a API é juntada em um arquivo só, para carregar menos arquivos. Isso ainda não foi testado.

## Fases

### Fase 1: Imagem de produção
> Atende: RN03, RN04, RN05, RN06

- [ ] `Dockerfile` e `.dockerignore`, na raiz: compila front e API, leva só o necessário e roda sem ser root. `.env`, `.git` e fotos locais ficam fora
- [ ] `api/src/configurar-app.ts` (novo): entrega do front (D1), usada por `main.ts` e pelos testes (D2)
- [ ] `api/src/ambiente.ts` (novo): conferência das variáveis (D3), chamada no começo do `main.ts`
- [ ] `api/src/app.module.ts`: esquema em memória em produção (D4)
- [ ] `docker-compose.yml`: serviço `site`, que só sobe quando pedido, com `docker compose up -d --build site`. Usa o banco e a pasta de fotos locais, na porta `PORTA_SITE`, 4301 por padrão
- [ ] `git rm --cached` nas 12 cópias em `api/arquivos/fotos`
- [ ] Testes: CA02 na API, com um front de mentira; CA03 para cada variável, e com a senha de exemplo
- [ ] Conferir CA04 e CA05 com as duas formas de subir
- [ ] `./scripts/check.sh` verde

### Fase 2: Fotos no Neon
> Atende: RN07, RN08, RN09

- [ ] `api/src/foto/armazenamento/` (novo): a interface, a pasta local e o Neon (D8), escolhidos pelas variáveis
- [ ] `api/src/foto/foto.service.ts`: usa a interface; o que muda em rede sai da transação (D9)
- [ ] `api/src/foto/foto.erros.ts`: `FOTO_INDISPONIVEL` (D10)
- [ ] `api/src/exemplos/carga-inicial.service.ts`: fotos antes da transação, apagadas se ela falhar (D9)
- [ ] Testes: os de `foto` e `exemplos` e2e continuam provando o mesmo na pasta local; o cliente do Neon contra um servidor HTTP de mentira, com sucesso, 404, erro e demora; CA08 na API e no formulário; transação que falha não deixa arquivo
- [ ] `./scripts/check.sh` verde

### Fase 3: Proteção
> Atende: RN13, RN14, RN15, RN16, RN17, RN18

- [ ] `api/src/limite/` (novo): contador com prazo e tamanho máximo (D11), `MUITAS_TENTATIVAS` e a leitura da origem (D13), com testes próprios e relógio simulado
- [ ] `api/src/sessao/`, `proprietario/`, `interesse/` e `foto/`: aplicar os limites (D12)
- [ ] `api/src/sessao/cookie.ts`: `Secure` em produção (D15)
- [ ] `api/src/app.module.ts`: resposta genérica, sem sugestão de campo; registro do erro sem os valores (D14)
- [ ] `api/src/database/opcoes.ts`: prazo para conectar (D16)
- [ ] `api/test/apoio.ts`: limites folgados por padrão, porque os testes criam muito mais do que 10 interesses da mesma origem
- [ ] Testes em `api/test/limites.e2e-spec.ts`, com os limites reais: CA12 e CA13, e 20 logins errados ao mesmo tempo, com só 10 senhas conferidas
- [ ] Testes: CA14, com um erro forçado que tem e-mail na consulta, ausente da resposta e do log; o cookie do CA11
- [ ] `./scripts/check.sh api` verde

### Fase 4: Demonstração e documentação
> Atende: RN12, RN19, RN20, RN21, RN22, RN23

- [ ] `web/angular.json`, `web/src/app/app.html` e `app.scss`: o aviso (D6), fora do cabeçalho, que não existe no login e no cadastro
- [ ] `api/src/configurar-app.ts`: cabeçalho `X-Robots-Tag: noindex` em todas as respostas
- [ ] `render.yaml` (D7)
- [ ] `README.md`: seção "Publicar", com contas, variáveis, primeira subida, volta à versão anterior e limites gratuitos. As telas dos dois serviços são descritas pelo nome dos botões
- [ ] Testes: aviso ligado e desligado; CA10 no formulário "Alugar", no login e no cadastro, com HTML no lugar da resposta e com 429 e 503 sem corpo
- [ ] CA17 na imagem de produção, com banco vazio, e CA18 no navegador
- [ ] CA15 no repositório, nas camadas da imagem, no log e no front, com valores marcados
- [ ] `./scripts/check.sh` verde

### Fase 5: Publicar e medir
> Atende: RN01, RN02, RN07, RN08, RN10, RN11, RN13, RN14

**Você**, seguindo só o README, o que já prova o CA19:
- [ ] Neon: projeto na Virgínia (`aws-us-east-1`), espaço de fotos privado e credencial de leitura e escrita
- [ ] Levar a branch para a `main` e enviar
- [ ] Render: criar o serviço pelo `render.yaml` e preencher as variáveis

**Claude**, com o endereço do site:
- [ ] Origem (D13): errar a senha 10 vezes com um `X-Forwarded-For` diferente em cada e confirmar que a 11ª é recusada. De outra rede, com você, confirmar que o login funciona
- [ ] Dormir (D17 e D18): depois de 20 minutos parado, medir o tempo até acordar e a resposta a um envio de formulário. Aplicar o ajuste de cada decisão só se a medição pedir
- [ ] Fotos: o CA07, e o tráfego de uma abertura da listagem, para conferir a conta da spec. Ver também se o Render comprime o front, que tem 488 KB na primeira tela
- [ ] CA09 e CA11, no navegador

**Juntos**, porque dependem do painel:
- [ ] CA06, reiniciando o serviço
- [ ] CA01: uma mudança visível e, depois, uma publicação sem `DATABASE_URL`, com o site acessado durante a falha
- [ ] Voltar à versão anterior uma vez, como o README ensina, e religar a publicação automática, que o Render desliga nessa hora

### Fase 6: Conferência final
> Atende: o fluxo completo

- [ ] CA16 com capturas em 1280, 768, 375 e 320 px, em todas as telas, com e sem login
- [ ] No site: criar conta, publicar imóvel com foto, enviar interesse sem login e vê-lo no sino
- [ ] Avisos no topo das specs 002, 006 e 008, e a feature na lista do `README.md`
- [ ] `./scripts/check.sh` completo verde

## Onde cada critério é provado
| Critério | Teste automático | Imagem na máquina local | Site publicado |
|---|---|---|---|
| CA01, CA06, CA09 | | | fase 5 |
| CA02, CA03 | fase 1 | | |
| CA04, CA05 | | fase 1 | |
| CA07 | fase 2, menos o acesso direto | | fase 5 |
| CA08 | fase 2 | | |
| CA10 | fase 4 | | fase 5, com o servidor dormindo |
| CA11 | fase 3 | | fase 5 |
| CA12, CA13 | fase 3 | | CA12 na fase 5 |
| CA14 | fase 3 | | |
| CA15, CA17, CA18 | | fase 4 | |
| CA16 | fase 4, só se aparece | fase 6 | |
| CA19 | | | fase 5 |

## Verificação e colheita
- [ ] `revisor-aceite`
- [ ] `revisor-invariantes`
- [ ] `colhedor`

Candidatos à colheita: limite de tentativas, que hoje é pendência do `escala.md`; armazenamento de foto atrás de uma interface e chamada de rede fora da transação (D9); operação pública nova precisa de limite (D11 e D12); variável obrigatória nova entra também em `ambiente.ts`, no `render.yaml` e no README; e o que a fase 5 medir do Render.

Ressalvas aceitas:
- Quem estiver com o site aberto durante uma publicação pode precisar recarregar para abrir uma tela nova, porque os arquivos da versão antiga deixam de existir.
