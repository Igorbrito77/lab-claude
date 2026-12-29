---
name: aluguel
description: >-
  Regras de negócio do aluguel de imóveis: imóvel, inquilino, contrato, cobrança e pagamento. Use ao
  escrever spec ou plano, e ao implementar ou revisar qualquer regra desses temas. NÃO use para
  convenção de código (→ backend, frontend).
---

# Aluguel de imóveis

Estado: imóveis, pedidos de quem quer alugar e conversas com o proprietário já existem; inquilino, contrato,
cobrança e pagamento, não.

## Conceitos
| Termo | O que é |
|---|---|
| Imóvel | Unidade que pode ser alugada, com endereço e valor anunciado |
| Conta | Cadastro com e-mail e senha, de quem anuncia ou quer alugar. No código, é `Proprietario` |
| Candidato | Quem pediu para alugar um imóvel, com login ou sem. No código, é `Interesse`. Só o que pediu com login tem conta ligada; o e-mail digitado NUNCA serve para ligar, porque não é confirmado |
| Conversa | Mensagens entre duas contas, sem ligação com um imóvel. No máximo uma por par, não importa quem começou. Começa pelo anúncio (com o dono) ou pelo pedido (com o candidato que tem conta). Não se edita nem se apaga |
| Inquilino | Pessoa que aluga |
| Contrato | Liga um imóvel a um inquilino por um período, com valor e dia de vencimento |
| Cobrança | Valor devido de um contrato em uma competência (mês/ano) |
| Pagamento | Registro de que uma cobrança foi paga |

"Vigente" é o contrato não encerrado cujo período inclui a data de referência.

## Invariantes
1. Um imóvel NUNCA tem dois contratos com períodos sobrepostos. Garanta no banco também, porque a
   checagem só no código falha com duas gravações simultâneas.
2. O contrato guarda o próprio valor. Mudar o valor anunciado do imóvel NUNCA altera contrato existente.
3. Existe no máximo uma cobrança por contrato e competência.
4. Cobrança paga NUNCA é alterada nem apagada. Correção é por estorno.
5. Registro com histórico NUNCA é apagado, só inativado.
6. Dinheiro é `numeric(12,2)` no banco e NUNCA passa por ponto flutuante.

## Decisões em aberto
Não invente a resposta. Pergunte ao escrever a spec que tocar no tema.
- Multa e juros por atraso: percentual e carência.
- Reajuste anual: índice e quem aplica.
- Rescisão antes do prazo: multa e cobranças futuras.
- Vencimento nos dias 29 a 31 em mês curto.
- Um contrato pode ter mais de um inquilino ou fiador?

## Armadilhas
Nenhuma ainda. O agente `colhedor` acrescenta aqui.
