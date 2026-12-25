# Escala

Complementa as invariantes 10 a 12 da skill `backend`. O gargalo costuma ser a quantidade de idas ao banco e
o volume devolvido, não o cálculo. Meça antes de otimizar.

## Perguntas antes de escrever
1. **O que cresce?** Imóveis, candidatos e sessões crescem; fotos por imóvel, não (até 10).
2. **Quantas idas ao banco por pedido?** Uma no total ou uma por item da lista?
3. **Quantas linhas e quantos bytes voltam** no pior caso?
4. **Quem pode chamar?** Operação com `@Publico()` recebe pedido de qualquer um, quantas vezes quiser.

## Receitas
- **Limite:** use `take` com `criadoEm DESC, id DESC`. Com `relations` de lista, `take` conta imóveis; o
  `limit()` do query builder conta linhas do JOIN e corta as fotos do último.
- **Próxima página:** para lista longa, prefira cursor a `skip`, que lê e descarta tudo o que pulou. O cursor
  leva só o `id`, e o banco busca o `criado_em` dele: o `Date` do JavaScript perde os microssegundos do
  Postgres, e a comparação repetiria ou pularia item.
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
| Lista inteira, como hoje | 47 ms | 27.000 linhas, uns 12 MB de texto, com ordenação em disco |
| 20 primeiros, sem índice novo | 2,7 ms | 60 linhas |
| 20 primeiros, com índice em `(criado_em DESC, id DESC) WHERE ativo` | 0,2 ms | 60 linhas |
| Municípios e bairros | 3 ms | 108 linhas |

O que resolve é o limite. O índice ainda não se justifica com esse volume.

## Pendências conhecidas
Já existiam quando as invariantes 7 a 12 foram escritas. Não são achado em diff que não toque nelas; ao tocar,
pergunte se é hora de resolver.
- `anuncios`, `meusImoveis` e `candidatos` não têm limite. As specs 002, 005 e 007 deixaram paginação de fora.
- Não há limite de tentativas em `entrar`, `cadastrarProprietario` e `registrarInteresse`. A spec 006 deixou de
  fora enquanto o sistema roda só na máquina local.
- O banco usa o padrão: 10 conexões, espera sem prazo por uma livre e consulta sem tempo máximo.
- `ids` de `marcarNotificacoesComoLidas` não tem `@ArrayMaxSize`.
- `Anuncio.meu` consulta a sessão a cada item, sem aviso na `description`. Hoje só a tela do imóvel o pede.
