import { normalizar } from '../texto';

/** Só abreviações sem outro sentido: "D.", por exemplo, pode ser Dom ou Dona. */
const ABREVIACOES = new Map(
  Object.entries({
    al: 'alameda',
    av: 'avenida',
    est: 'estrada',
    estr: 'estrada',
    pc: 'praca',
    pca: 'praca',
    r: 'rua',
    rod: 'rodovia',
    trav: 'travessa',
    tv: 'travessa',
    cap: 'capitao',
    cel: 'coronel',
    dep: 'deputado',
    dr: 'doutor',
    dra: 'doutora',
    eng: 'engenheiro',
    gen: 'general',
    gov: 'governador',
    mal: 'marechal',
    pe: 'padre',
    pres: 'presidente',
    prof: 'professor',
    profa: 'professora',
    sen: 'senador',
    sta: 'santa',
    sto: 'santo',
    ver: 'vereador',
  }),
);

const porExtenso = (nome: string) =>
  normalizar(nome)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((palavra) => ABREVIACOES.get(palavra) ?? palavra)
    .join(' ');

/**
 * Compara nomes de rua ou de cidade sem diferenciar acentos, pontuação e abreviações. As palavras têm de
 * ser as mesmas: por semelhança, "Avenida Paulista" casaria com "Rua Nazaré Paulista".
 */
export function mesmoNome(a: string, b: string): boolean {
  return porExtenso(a) === porExtenso(b);
}
