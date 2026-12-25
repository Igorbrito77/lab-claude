# Escala

Complementa as invariantes 10 a 12 da skill `backend`. O gargalo costuma ser a quantidade de idas ao banco e
o volume devolvido, não o cálculo. Meça antes de otimizar.

## Perguntas antes de escrever
1. **O que cresce?** Imóveis, candidatos e sessões crescem; fotos por imóvel, não (até 10).
2. **Quantas idas ao banco por pedido?** Uma no total ou uma por item da lista?
3. **Quantas linhas e quantos bytes voltam** no pior caso?
4. **Quem pode chamar?** Operação com `@Publico()` recebe pedido de qualquer um, quantas vezes quiser.

## Receitas
- **Limite:** use `take` com `criadoEm DESC, id DESC`, e NUNCA ordene por coluna de uma relação de lista na
  mesma consulta. Com `fotos: { ordem: 'ASC' }` no `order`, o TypeORM passa a contar fotos: pedir 16 imóveis
  com 3 fotos cada devolveu 6 (medido no 1.1.4). Ordene as fotos depois, em memória. O `limit()` do query
  builder conta linhas do JOIN em qualquer caso. Com `select` parcial, ponha nele as colunas do `order`, senão a
  consulta com `take` falha (`api/src/anuncio/anuncio.service.ts`).
- **Página:** listagem paginada usa `PaginaArgs`, `PaginaDe` e `paginar` (`api/src/comum/pagina.ts`). O tamanho
  é constante no código, e quem chama não o escolhe. É por deslocamento, com contagem antes, para a tela
  mostrar os números; pedir além da última devolve a última.
- **Página com junções:** busque primeiro só os ids da página, com `offset` e `limit`, e depois os detalhes deles.
  Em uma consulta só, o TypeORM juntava as relações antes do corte e lia tabelas inteiras: levou 8,8 ms
  (`listar`, em `api/src/conversa/conversa.service.ts`).
- **Limite por tempo:** para limitar os envios de uma conta por minuto, conte no banco, na mesma transação e depois
  de travar a linha da conta: sem a trava, passaram 27 envios simultâneos onde cabiam 20. Contador na memória
  zera ao reiniciar. Indexe `(autor, data)` (`reservarEnvio`, em `api/src/conversa/conversa.service.ts`).
- **Cursor:** para lista longa percorrida em sequência, sem número de página, prefira cursor a `skip`, que lê e
  descarta tudo o que pulou. Leve só o `id` e compare no banco: o `Date` do JavaScript perde os microssegundos
  do Postgres, e a comparação repetiria ou pularia item (`localizar`, em
  `api/src/interesse/interesse.service.ts`).
- **Carga em lote:** junte os ids da página, faça uma consulta com `In(ids)` e monte com `Map`. Não passe
  milhares de ids: o Postgres aceita até 65.535 parâmetros por comando. Para volume, use subconsulta.
- **Contagem e agregação:** no banco, com `GROUP BY`, como `contarPorImovel`
  (`api/src/interesse/interesse.service.ts`). Não carregue a lista para contar em memória.
- **Índice:** o Postgres não cria índice para chave estrangeira; declare com `@Index` na entity, na mesma
  migration da coluna. Função sobre a coluna (`lower(cidade)`) não usa o índice comum, e `ILIKE '%x%'` também
  não. Índice deixa a gravação mais lenta: crie com uma medição que o justifique.
- **Tempo máximo:** em `api/src/database/opcoes.ts`, as opções são `poolSize`, `connectTimeoutMS` e
  `extra: { statement_timeout }`. O `statement_timeout` vale também para as migrations, que rodam na subida.
- **CPU:** trabalho síncrono pesado (imagem, planilha) para a API inteira, não só o pedido. Use a versão
  assíncrona, como em `api/src/proprietario/senha.ts`.

## Como medir
O banco de desenvolvimento tem poucos registros, e nele o Postgres sempre prefere ler a tabela toda. NUNCA
gere massa nele: use um Postgres descartável com a mesma estrutura.

```bash
docker run -d --rm --name medicao --memory=1g -e POSTGRES_PASSWORD=x -e POSTGRES_DB=medicao postgres:17-alpine
# Espere o banco aceitar conexão antes de seguir.
docker compose exec -T db pg_dump -U aluguel -d aluguel -s --no-owner |
  docker exec -i medicao psql -q -U postgres -d medicao
# Gere os dados com INSERT ... SELECT ... FROM generate_series(1, 10000) e rode VACUUM ANALYZE.
docker exec -i medicao psql -U postgres -d medicao -c "EXPLAIN (ANALYZE, BUFFERS) SELECT ..."
docker stop medicao
```

No plano, procure:
- `Seq Scan` em tabela grande que aproveita poucas linhas;
- `external merge Disk`, a ordenação que não coube na memória;
- `rows` estimado muito longe do real.

`EXPLAIN ANALYZE` executa o comando: use só em `SELECT`.

## Medições de referência
25/12/2026, Postgres 17 em contêiner de 1 GB, 10 mil imóveis (9 mil ativos) com 3 fotos cada. É o tempo de um
SQL equivalente ao da listagem de anúncios, sem a montagem dos objetos e do JSON na API.

| Consulta | Tempo | Devolve |
|---|---|---|
| Lista inteira, sem limite | 47 ms | 27.000 linhas, uns 12 MB de texto, com ordenação em disco |
| 20 primeiros, sem índice novo | 2,7 ms | 60 linhas |
| 20 primeiros, com índice em `(criado_em DESC, id DESC) WHERE ativo` | 0,2 ms | 60 linhas |
| Municípios e bairros | 3 ms | 108 linhas |

Já paginado (spec 008), com 10 mil imóveis e 10 mil pedidos de um dono: anúncios, primeira ou última página,
15 ms; candidatos, 19 a 20 ms; candidatos com busca, 108 ms se acha todos e 47 ms se não acha nenhum (medida
antes de o texto procurado também ser normalizado no banco); `imoveisComCandidatos` com 100 imóveis, 3 ms.

O que resolve é o limite. O índice ainda não se justifica com esse volume.

## Pendências conhecidas
Já conhecidas e deixadas como estão. Não são achado em diff que não toque nelas; ao tocar, pergunte se é hora
de resolver.
- O limite de uma página vale por campo do GraphQL: repetido com apelidos na mesma requisição, devolve ou marca
  mais de uma (spec 008).
- Não há limite de tentativas em `entrar`, `cadastrarProprietario` e `registrarInteresse`. A spec 006 deixou de
  fora enquanto o sistema roda só na máquina local.
- O banco usa o padrão: 10 conexões, espera sem prazo por uma livre e consulta sem tempo máximo.
- `Anuncio.meu` consulta a sessão a cada item, sem aviso na `description`. Hoje só a tela do imóvel o pede.

Exceção aprovada à invariante 10: `imoveisComCandidatos` não tem limite, porque cortar as opções do filtro
esconderia imóvel (D7 do plano da 008).
