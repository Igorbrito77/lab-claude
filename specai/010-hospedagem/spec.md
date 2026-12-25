# Spec 010: Hospedagem gratuita com Render e Neon

Status: aprovada

## Motivação
A aplicação só roda na máquina de quem a instala. Para mostrar o projeto a alguém, é preciso pedir que a pessoa instale o
Docker ou fazer uma chamada com a tela compartilhada. Esta feature coloca o sistema em um endereço público, sem custo, e
acrescenta as proteções que ficaram de fora enquanto ele era só local.

## Escopo
1. Imagem de produção única, com o front e a API no mesmo endereço, publicada no Render.
2. Banco e fotos no Neon.
3. Proteções para a internet: cookie só por HTTPS, limite de tentativas e API sem ferramentas de desenvolvimento.
4. Aviso de site de demonstração.
5. Passo a passo da publicação no README.

## Fora do escopo
- Domínio próprio, plano pago e uso profissional do sistema.
- Impedir que o servidor durma, com acessos automáticos de tempos em tempos.
- Mapa no site publicado. A chave usada hoje é só para testes, como diz o README.
- Reduzir o tamanho das fotos no envio (P6).
- Confirmação de e-mail, recuperação de senha, captcha e tela para moderar anúncios.
- Rodar o `check.sh` no GitHub a cada envio.
- Levar para o site os dados do banco local.

## Conceitos
| Termo | O que é |
|---|---|
| Site publicado | A aplicação no Render, no endereço público |
| Ambiente local | A aplicação na máquina do dev, com `docker compose up -d` |
| Dormir | O Render desliga o servidor depois de 15 minutos sem acesso e o liga de novo no acesso seguinte |
| Origem | O endereço de internet (IP) de quem acessa. Pessoas na mesma rede costumam ter a mesma origem |

## O que os planos gratuitos oferecem
Conferido na documentação do Render e do Neon em 25/12/2026.

| Recurso | Limite | O que significa aqui |
|---|---|---|
| Servidor (Render) | 0,1 CPU e 512 MB. Dorme após 15 minutos e leva cerca de 1 minuto para acordar | O primeiro acesso é lento |
| Horas do servidor (Render) | 750 por mês | Bastam para um serviço ligado o mês inteiro (744 horas) |
| Disco (Render) | Apagado a cada publicação, reinício ou vez que dorme | As fotos não podem ficar nele |
| Banco (Neon) | 1 GB e 100 CU-horas por mês, ou 400 horas ligado no menor tamanho. Dorme após 5 minutos e acorda em menos de 1 segundo | Uma tela com login aberta o mês inteiro esgota as horas, porque o sino consulta a API sem parar |
| Fotos (Neon) | 5 GB | Cerca de mil fotos do tamanho máximo |
| Tráfego | 5 GB por mês no Render e outros 5 GB no Neon | Cerca de 2.500 aberturas da listagem com as fotos de exemplo, ou 60 com fotos de 5 MB |

Sem cartão cadastrado, passar do limite não gera cobrança: o site sai do ar até o mês seguinte.

## Regras de negócio

### Publicação
- **RN01 - QUANDO** a `main` é atualizada no GitHub **ENTÃO** o site é publicado de novo, sem passo manual (P4). As outras branches nunca são publicadas.
- **RN02 - SE** a montagem da imagem, uma migration ou a subida falhar **ENTÃO** a versão anterior continua no ar, e o motivo fica no log do Render.
- **RN03 -** O front, a API e as fotos atendem no mesmo endereço HTTPS. Abrir um link direto ou recarregar qualquer tela funciona. Operação ou foto que não existe recebe a recusa da API, e não a tela inicial.
- **RN04 - SE** o site subir sem uma variável obrigatória, ou com a `SENHA_PANCHO` do `.env.example`, **ENTÃO** ele não inicia, e o log diz qual variável corrigir, sem mostrar o valor.
- **RN05 -** O ambiente local continua como é: `docker compose up -d`, sem conta em nenhum serviço, com o banco no container e as fotos na pasta local.
- **RN06 - QUANDO** o dev quer conferir antes de publicar **ENTÃO** sobe a imagem de produção na própria máquina com um comando, usando o banco e a pasta locais.

### Fotos
- **RN07 - QUANDO** o site recebe uma foto **ENTÃO** ela é guardada no Neon e continua disponível depois de publicar, reiniciar ou dormir. Vale também para as fotos de exemplo.
- **RN08 -** O endereço da foto, os formatos, os limites e a limpeza das abandonadas não mudam (002). O arquivo só é acessível pela API, nunca direto no Neon.
- **RN09 - SE** o Neon não responder durante o envio **ENTÃO** nada é gravado, a tela avisa, e o que já foi preenchido não se perde. **SE** a falha for ao mostrar uma foto **ENTÃO** o resto da tela funciona.

### Servidor que dorme
- **RN10 - QUANDO** alguém abre o site com o servidor dormindo **ENTÃO** vê a tela de espera do Render, e o site abre em até 2 minutos.
- **RN11 - QUANDO** o servidor ou o banco dorme e acorda **ENTÃO** nada se perde: dados, fotos e login, que continua valendo por 8 horas (RN07 da 002). A primeira consulta depois disso não falha.
- **RN12 - SE** uma ação em uma tela já aberta encontrar o servidor dormindo **ENTÃO** a tela mostra que está carregando e, se não der certo, avisa e permite tentar de novo, com o que foi digitado. Resposta que não veio da API, como a tela de espera do Render, conta como falha.

### Proteção
- **RN13 -** No site publicado, o cookie do login só trafega por HTTPS.
- **RN14 - SE** uma origem errar a senha 10 vezes em 15 minutos (P5) **ENTÃO** os logins seguintes dela são recusados até o prazo passar, mesmo com a senha certa. A tela diz para esperar, com a mesma mensagem para e-mail que existe e que não existe.
- **RN15 - SE** uma origem passar de 5 contas criadas ou de 10 interesses enviados em uma hora, ou uma conta passar de 60 fotos enviadas em uma hora (P5), **ENTÃO** a API recusa os seguintes, e a tela diz para esperar, sem perder o que foi preenchido.
- **RN16 -** O limite conta tentativas, e não requisições: várias tentativas dentro de uma única requisição GraphQL contam uma a uma.
- **RN17 -** O site publicado não oferece o GraphiQL nem descreve a API a quem pergunta. Erro inesperado recebe uma mensagem genérica, e o detalhe fica só no log.
- **RN18 -** Senha, credencial do Neon e endereço de conexão do banco ficam só no painel do Render e **NUNCA** aparecem no repositório, na imagem, no log ou no que vai para o navegador.

### Site de demonstração
- **RN19 - ENQUANTO** alguém usa o site publicado **ENTÃO** todas as telas avisam que é uma demonstração e pedem para não informar dados reais (P1). No ambiente local o aviso não aparece.
- **RN20 -** O site publicado pede aos buscadores para não aparecer nos resultados (P1).
- **RN21 - QUANDO** o site sobe com o banco vazio **ENTÃO** cria os três proprietários de exemplo (RN22 a RN25 da 008), com uma `SENHA_PANCHO` própria do site, que não é divulgada no README nem nas telas (P3).
- **RN22 - ENQUANTO** o site não tiver chave do Google **ENTÃO** o lugar do mapa mostra "Mapa indisponível no momento" (RN18 da 004). O preenchimento pelo CEP e a lista de municípios funcionam.

### Documentação
- **RN23 -** O README ensina a publicar do zero: contas, variáveis, primeira subida e como voltar à versão anterior. Diz também quais são os limites gratuitos e o que acontece quando acabam.

## Critérios de aceite
CA01, CA06, CA07, CA09, CA11 e CA19 dependem dos serviços reais. Os outros podem ser conferidos com a imagem de produção na máquina
local (RN06).

### Publicação
- **CA01 (RN01, RN02): publicar e falhar**
  - **Dado** o site no ar
  - **Quando** a `main` recebe uma mudança visível e, depois, o site é publicado com uma variável obrigatória a menos
  - **Então** a mudança aparece sem passo manual, e a segunda publicação falha sem tirar o site do ar
- **CA02 (RN03): link direto**
  - **Dado** o link da tela de um imóvel
  - **Quando** ele é aberto em outro navegador e recarregado, e depois é pedida uma foto que não existe
  - **Então** a tela aparece nos dois primeiros casos, e a foto recebe a recusa 404 da API
- **CA03 (RN04): configuração incompleta**
  - **Dado** a imagem de produção
  - **Quando** ela sobe sem `DATABASE_URL` e, depois, com a `SENHA_PANCHO` do `.env.example`
  - **Então** não inicia em nenhum dos casos, e o log cita a variável sem mostrar o valor
- **CA04 (RN05, RN19): ambiente local**
  - **Dado** uma máquina só com Docker e o `.env` de hoje, sem variável nova
  - **Quando** o dev roda `docker compose up -d` e cadastra um imóvel com foto
  - **Então** tudo funciona, a foto fica na pasta local, e nenhuma tela mostra o aviso de demonstração
- **CA05 (RN06): conferir antes de publicar**
  - **Dado** o ambiente local
  - **Quando** o dev roda o comando da imagem de produção
  - **Então** abre em um só endereço o front, a API e as fotos

### Fotos
- **CA06 (RN07): fotos permanecem**
  - **Dado** um imóvel com foto enviada pelo site e os imóveis de exemplo
  - **Quando** o serviço é reiniciado no painel do Render
  - **Então** todas as fotos continuam aparecendo
- **CA07 (RN08): mesmas regras**
  - **Dado** as fotos guardadas no Neon
  - **Quando** são enviados um JPEG válido, um texto renomeado para `.jpg` e um JPEG de 6 MB, e alguém pede o arquivo do primeiro direto ao Neon, sem credencial
  - **Então** só o primeiro é aceito, e o pedido direto é recusado
- **CA08 (RN09): armazenamento fora do ar**
  - **Dado** o armazenamento sem responder
  - **Quando** o Pancho envia um imóvel com foto, um visitante abre a listagem, e o Pancho tenta de novo com o armazenamento de volta
  - **Então** o Pancho vê o aviso com o formulário preenchido e depois consegue gravar, e o visitante vê os dados dos imóveis

### Servidor que dorme
- **CA09 (RN10, RN11): acordar**
  - **Dado** o Pancho com login feito há 1 hora e o site há 20 minutos sem acesso
  - **Quando** ele abre "Meus imóveis"
  - **Então** em até 2 minutos vê os imóveis com as fotos, sem erro e sem entrar de novo
- **CA10 (RN12): dormiu com a tela aberta**
  - **Dado** o formulário "Alugar" preenchido
  - **Quando** o envio recebe uma página HTML no lugar da resposta da API, e o visitante tenta de novo com ela no ar
  - **Então** vê o aviso com os dados no formulário e, depois, a confirmação, com um único interesse gravado

### Proteção
- **CA11 (RN13): cookie**
  - **Dado** o site publicado
  - **Quando** o Pancho entra, e depois alguém abre o endereço com `http://`
  - **Então** o cookie tem `Secure`, `HttpOnly` e `SameSite=Strict`, e o acesso é levado para HTTPS
- **CA12 (RN14): senha errada**
  - **Dado** 10 senhas erradas da mesma origem em 15 minutos
  - **Quando** ela tenta a senha certa do Pancho e um e-mail que não existe, e outra origem entra como Pancho
  - **Então** as duas primeiras são recusadas com a mesma mensagem, a outra origem entra, e a primeira volta a entrar quando o prazo passa
- **CA13 (RN15, RN16): excesso**
  - **Dado** uma origem com 5 contas criadas e 10 interesses enviados na última hora, e uma conta com 60 fotos
  - **Quando** a API recebe mais um de cada e, de outra origem, uma requisição com 20 interesses
  - **Então** recusa os três primeiros sem gravar nada e, na última, grava só os 10 primeiros
- **CA14 (RN17): API fechada**
  - **Dado** a imagem de produção
  - **Quando** alguém abre `/graphql` no navegador, pede a descrição da API e provoca um erro inesperado
  - **Então** não vê o GraphiQL, não recebe a descrição e vê uma mensagem sem nome de tabela, caminho de arquivo ou consulta
- **CA15 (RN18): segredos**
  - **Dado** os valores usados na configuração
  - **Quando** são procurados no repositório, nas camadas da imagem, no log e nos arquivos do front
  - **Então** não aparecem em nenhum deles

### Site de demonstração e documentação
- **CA16 (RN19, RN20): aviso**
  - **Dado** a imagem de produção
  - **Quando** todas as telas são abertas com 1280, 768, 375 e 320 px de largura
  - **Então** mostram o aviso sem rolagem horizontal e sem cobrir nenhum botão, e a resposta pede aos buscadores para não indexar
- **CA17 (RN21): dados de exemplo**
  - **Dado** um banco vazio
  - **Quando** o site sobe, a Marina altera um imóvel, e o site sobe de novo
  - **Então** há 29 imóveis com fotos, sem duplicar, a alteração continua, e a senha dela é a configurada no site
- **CA18 (RN22): sem mapa**
  - **Dado** o site sem chave do Google
  - **Quando** alguém abre um imóvel, e o Pancho digita um CEP no cadastro
  - **Então** o lugar do mapa mostra o texto de indisponível, e o endereço é preenchido
- **CA19 (RN23): publicar do zero**
  - **Dado** uma pessoa sem conta no Render nem no Neon
  - **Quando** ela segue só o README
  - **Então** chega ao site no ar com os dados de exemplo

## O que muda nas specs anteriores
| Antes | Passa a ser |
|---|---|
| 002: publicar na internet está fora do escopo | Entra nesta |
| RN15 da 002: nenhum serviço pago ou de nuvem é usado | Continua valendo no ambiente local. O site publicado usa o Render e o Neon, nos planos gratuitos |
| 002: fotos em pasta local | Continua no ambiente local. No site, ficam no Neon (RN07) |
| 006: limite de tentativas e proteção contra cadastro automático estão fora do escopo | O limite entra (RN14 e RN15). O captcha continua fora |
| 008: limite de tentativas no login, no cadastro e no envio de interesse está fora do escopo | Entra (RN14 e RN15) |
| RN25 da 008: a senha dos exemplos é a do `.env` | No site publicado, é a configurada no Render (RN21) |

## Restrições do projeto
- Depende da 008, que está em execução e define os dados de exemplo e o tamanho das páginas. Não depende da 009.
- Nenhuma invariante da skill `aluguel` muda.
- **Região:** servidor, banco e fotos ficam na Virgínia (EUA). O Render não tem região na América do Sul, e o Neon ainda não guarda arquivos em São Paulo. A região do serviço no Render não pode ser trocada depois.
- **Mesmo endereço (RN03):** o cookie do login é `SameSite=Strict`, e o front chama a API por caminho relativo. Separar os dois exigiria afrouxar o cookie.
- **Invariante 12 da skill `backend`:** com as fotos no Neon, gravar uma foto vira chamada de rede, que não pode ficar dentro de uma transação. Hoje a carga inicial grava as fotos dentro dela e precisa ser reorganizada.
- **O que só o dono do projeto pode fazer:** criar as contas, ligar o Render ao GitHub, preencher as variáveis no painel e enviar para a `main`.

## Limites aceitos
- O primeiro acesso depois de um tempo parado demora cerca de 1 minuto, e cada clique vai até os Estados Unidos.
- Se um limite mensal acabar, o site fica fora do ar até o mês seguinte. Poucas fotos grandes, muito vistas, bastam para isso.
- Não há backup próprio. O Neon permite voltar o banco em até 6 horas, mas não as fotos junto.
- Pessoas na mesma rede dividem o mesmo limite de tentativas, e ele recomeça quando o servidor reinicia.
- Anúncio impróprio só pode ser retirado direto no banco.
- Voltar para uma versão anterior não desfaz as migrations.

## O que a documentação não responde
O [plano](plan.md) diz como cada ponto é tratado e confere os três primeiros no site antes de ele ser divulgado:
- Como a API descobre a origem de quem acessa atrás do Render (RN14 e RN15).
- O que o Render responde a uma chamada da API, e não a uma tela, enquanto o servidor acorda (RN12).
- Se a troca de versão sem queda vale também para o plano gratuito (RN02).
- Quanto demora a primeira subida com 0,1 CPU. Medido na máquina local: 22 segundos, com prazo de 15 minutos.

## Decisões confirmadas
Nenhuma pergunta em aberto. As propostas foram aceitas pelo dono do projeto em 25/12/2026.

- [x] **P1 - O site é só uma demonstração, com aviso e fora dos buscadores?** Sim. O formulário "Alugar" pede nome, e-mail e telefone, e receber dados reais traz obrigações da LGPD que o projeto não atende.
- [x] **P2 - Qualquer pessoa pode criar conta e publicar imóvel no site?** Sim, com os limites da RN15, para quem visita poder testar tudo. Foto ou texto impróprio só sai pelo banco, e esse risco foi aceito.
- [x] **P3 - A senha das contas de exemplo fica só com o dono do projeto?** Sim. Divulgada, qualquer um alteraria os imóveis de exemplo e veria os candidatos deles.
- [x] **P4 - Atualizar a `main` já publica?** Sim, porque o envio é sempre manual e vem depois do `check.sh`.
- [x] **P5 - Os limites estão bons?** Sim: 10 senhas erradas em 15 minutos, 5 contas e 10 interesses por hora por origem, e 60 fotos por hora por conta.
- [x] **P6 - Reduzir as fotos no envio pode ficar para depois?** Sim. Com pouco acesso, os 5 GB por mês bastam.
