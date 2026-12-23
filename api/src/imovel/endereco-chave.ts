export interface EnderecoComparavel {
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string | null;
}

/**
 * Monta a chave que identifica um endereço (RN05). Dois endereços são o mesmo
 * quando as chaves são iguais, e a restrição única do banco se apoia nela.
 *
 * Mudar esta regra exige migration para recalcular as chaves já gravadas.
 */
export function montarEnderecoChave(endereco: EnderecoComparavel): string {
  // JSON mantém os campos separados: número "1" com complemento "2" não vira "12".
  return JSON.stringify([
    endereco.cep.replace(/\D/g, ''),
    normalizar(endereco.logradouro),
    normalizar(endereco.numero),
    normalizar(endereco.complemento ?? ''),
  ]);
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
