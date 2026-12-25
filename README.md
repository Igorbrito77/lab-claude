# Lab de aluguel de imóveis

Projeto de estudo: um sistema pequeno de aluguel de imóveis, feito do zero, para praticar
desenvolvimento com IA usando o Claude Code.

**Stack:** NestJS 12, GraphQL e TypeORM na API, Postgres 17, Angular 22 no front. Tudo em Docker.

## Rodar
```bash
cp .env.example .env    # só na primeira vez; troque a SENHA_PANCHO
docker compose up -d
```

| Serviço | Endereço |
|---|---|
| Front | http://localhost:4300 |
| API (GraphiQL) | http://localhost:3100/graphql |
| Postgres | `localhost:5433`, usuário, senha e banco `aluguel` |

Na primeira vez, a instalação das dependências leva cerca de um minuto. Senhas, chaves e portas ficam no
`.env`, que não vai para o git. Variável nova entra também no `.env.example`, com valor fictício.

### Mapa dos imóveis
O mapa é do Google e é opcional: sem chave, o lugar dele mostra "Mapa indisponível no momento", e o resto funciona.
Para ver o mapa:

1. Crie uma [Maps Demo Key](https://developers.google.com/maps/demo-key), gratuita e sem cartão.
2. Preencha `CHAVE_GOOGLE_MAPS` no `.env` e rode `docker compose up -d`, que recria o front com a chave.

São 100 pedidos por dia para cada API do Google, e abrir a tela de um imóvel gasta 1 mapa e de 1 a 3 buscas de
endereço. A chave é só para testes: para publicar o sistema, seria preciso outra. Os 5 imóveis de exemplo têm ruas
fictícias, então aparecem com "Localização aproximada", sem marcador.

O preenchimento do endereço pelo CEP usa o ViaCEP e não precisa de chave.

### Acesso
Quem procura imóvel não precisa de login. O proprietário de exemplo, Pancho, já vem com 5 imóveis: entre com
`pancho@example.com` e a `SENHA_PANCHO` do seu `.env`. Ela vale na primeira vez que a API sobe; trocar a
variável depois não muda a senha dele.

Para anunciar como outro proprietário, crie uma conta em "Cadastre-se", no cabeçalho. O sistema não envia e-mail,
então o endereço não é confirmado e não há como recuperar nem trocar a senha: quem a esquecer precisa criar outra
conta, com outro e-mail.

As fotos enviadas ficam em `api/arquivos/fotos/`, fora do git. Se apagar o banco, apague essa pasta também: sem
o banco, os arquivos não têm mais uso. Os créditos das fotos de exemplo estão em
[api/exemplos/CREDITOS.md](api/exemplos/CREDITOS.md).

Para ver o banco no pgAdmin, rode `docker compose up -d pgadmin` e abra http://localhost:5054. O servidor
"Lab aluguel" já vem cadastrado, sem login. Para parar, rode `docker compose stop pgadmin`: o `stop` e o
`down` sem nome de serviço não incluem o pgAdmin.

## Verificar
```bash
./scripts/check.sh
```
Roda formatação, lint, tipos, build, testes unitários e e2e. Aceita `api` ou `web` para rodar só um lado.

## Como a IA está organizada
| Onde | Para quê |
|---|---|
| `CLAUDE.md` | O que o Claude lê em toda sessão: comandos, fluxo e regras |
| `.claude/skills/` | Conhecimento por área, carregado quando o assunto aparece |
| `.claude/agents/` | Revisores e colhedor, cada um com um papel |
| `.claude/hooks/` | Trava automática: o Claude não faz push |
| `specai/` | Spec e plano de cada feature |

O fluxo é spec, plano, execução, verificação e colheita.

## Ordem sugerida das features
1. Cadastro de imóveis
2. Anúncio de imóveis, com login do proprietário, fotos e interesse em alugar
3. Notificações do proprietário, a cada novo interesse
4. Localização dos imóveis, com endereço pelo CEP e mapa
5. Filtros nas listagens, por lugar, tipo, quartos e preço
6. Cadastro de proprietários, com perfil e apresentação na tela do imóvel
7. Candidatos de todos os imóveis em um lugar só, com filtro, busca e contato
8. Cadastro de inquilinos
9. Contrato de aluguel, com bloqueio de períodos sobrepostos
10. Geração das cobranças mensais
11. Pagamento e atraso
