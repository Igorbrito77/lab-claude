/** Decimal como a API envia e recebe: texto com ponto, sem separador de milhar. */
type DecimalEmTexto = `${number}`;

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

// O Intl aceita o decimal em texto e formata sem passar por number, então os centavos não mudam.
export function formatarReais(valor: string): string {
  return reais.format(valor as DecimalEmTexto);
}

export function formatarDecimal(valor: string): string {
  return decimal.format(valor as DecimalEmTexto);
}

export function formatarCep(cep: string): string {
  return cep.replace(/^(\d{5})(\d{3})$/, '$1-$2');
}

/** Os 8 dígitos do CEP, digitado com ou sem hífen. Vazio se não estiver completo. */
export function lerCep(texto: string): string {
  const limpo = texto.trim();
  return /^\d{5}-?\d{3}$/.test(limpo) ? limpo.replace('-', '') : '';
}

/** "31999990000" vira "(31) 99999-0000". */
export function formatarTelefone(telefone: string): string {
  return telefone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
}

const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function formatarDataHora(iso: string): string {
  return dataHora.format(new Date(iso));
}

const hora = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });

/** "Hoje, 15:55", "Ontem, 09:05" ou, antes disso, a data completa, no fuso de quem vê. */
export function formatarQuando(iso: string, agora = new Date()): string {
  const quando = new Date(iso);
  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  if (quando.toDateString() === agora.toDateString()) return `Hoje, ${hora.format(quando)}`;
  if (quando.toDateString() === ontem.toDateString()) return `Ontem, ${hora.format(quando)}`;
  return formatarDataHora(iso);
}

const mesEAno = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

/** "novembro de 2026", no fuso de quem vê. */
export function formatarMesEAno(iso: string): string {
  return mesEAno.format(new Date(iso));
}

/**
 * Converte o que a pessoa digitou ("1.234,10") para o formato da API ("1234.10").
 * Devolve null se não estiver no formato brasileiro. "1234.10" é recusado de propósito:
 * tratar o ponto como milhar gravaria um valor cem vezes maior.
 */
export function lerDecimal(texto: string): string | null {
  const limpo = texto.trim();
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) return null;
  return limpo
    .replaceAll('.', '')
    .replace(',', '.')
    .replace(/^0+(?=\d)/, '');
}

/** "1234.1" vira 123410n, para comparar dinheiro sem ponto flutuante. Recebe o formato da API. */
export function emCentavos(valor: string): bigint {
  const [inteiros, centavos = ''] = valor.split('.');
  return BigInt(inteiros + centavos.padEnd(2, '0'));
}

/** Caminho inverso de lerDecimal, para preencher o campo na edição. */
export function escreverDecimal(valor: string): string {
  return valor.replace('.', ',');
}
