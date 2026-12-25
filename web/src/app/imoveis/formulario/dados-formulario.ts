import { Signal } from '@angular/core';
import {
  disabled,
  FieldValidator,
  maxLength,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import { escreverDecimal, formatarCep, lerDecimal } from '../../comum/formato';
import { DadosImovel, Imovel, TipoImovel } from '../imovel.model';
import { FotoEscolhida, fotoGravada, MAXIMO_DE_FOTOS } from './fotos/foto-escolhida';

/** O que está nos campos da tela: fora as fotos, tudo texto, como a pessoa digitou. */
export type DadosFormulario = Record<Exclude<keyof DadosImovel, 'tipo' | 'fotos'>, string> & {
  tipo: TipoImovel | '';
  fotos: FotoEscolhida[];
};

export const FORMULARIO_VAZIO: DadosFormulario = {
  tipo: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  valorAluguel: '',
  quartos: '',
  areaM2: '',
  descricao: '',
  fotos: [],
};

export function paraFormulario(imovel: Imovel): DadosFormulario {
  return {
    tipo: imovel.tipo,
    cep: formatarCep(imovel.cep),
    logradouro: imovel.logradouro,
    numero: imovel.numero,
    complemento: imovel.complemento ?? '',
    bairro: imovel.bairro,
    cidade: imovel.cidade,
    uf: imovel.uf,
    valorAluguel: escreverDecimal(imovel.valorAluguel),
    quartos: imovel.quartos?.toString() ?? '',
    areaM2: escreverDecimal(imovel.areaM2 ?? ''),
    descricao: imovel.descricao ?? '',
    fotos: imovel.fotos.map(fotoGravada),
  };
}

/** Só pode ser chamada com o formulário válido e todas as fotos já enviadas. */
export function paraDados(formulario: DadosFormulario): DadosImovel {
  const quartos = formulario.quartos.trim();
  return {
    tipo: formulario.tipo as TipoImovel,
    cep: formulario.cep.trim(),
    logradouro: formulario.logradouro.trim(),
    numero: formulario.numero.trim(),
    complemento: formulario.complemento.trim() || null,
    bairro: formulario.bairro.trim(),
    cidade: formulario.cidade.trim(),
    uf: formulario.uf,
    valorAluguel: lerDecimal(formulario.valorAluguel)!,
    quartos: quartos ? Number(quartos) : null,
    areaM2: lerDecimal(formulario.areaM2),
    descricao: formulario.descricao.trim() || null,
    fotos: formulario.fotos.map(({ id }) => id!),
  };
}

const OBRIGATORIO = { message: 'Campo obrigatório' };

/** Cidades da UF escolhida. `falhou` libera o texto livre, para o IBGE fora do ar não impedir o cadastro. */
export type ListaDeCidades = readonly string[] | 'carregando' | 'falhou';

export interface ContextoDasRegras {
  cidades: Signal<ListaDeCidades>;
  /** O imóvel como está gravado, na edição. */
  original: Signal<Imovel | undefined>;
}

/** Antecipa as regras da API para avisar cedo. Quem garante a regra é a API. */
export const regrasDoFormulario = ({ cidades, original }: ContextoDasRegras) =>
  schema<DadosFormulario>((imovel) => {
    required(imovel.tipo, OBRIGATORIO);
    required(imovel.cep, OBRIGATORIO);
    required(imovel.uf, OBRIGATORIO);
    required(imovel.valorAluguel, OBRIGATORIO);

    const textos = [
      [imovel.logradouro, 150],
      [imovel.numero, 10],
      [imovel.bairro, 80],
      [imovel.cidade, 80],
    ] as const;
    for (const [campo, maximo] of textos) {
      required(campo, OBRIGATORIO);
      validate(campo, naoSoEspacos);
      maxLength(campo, maximo, { message: `Use até ${maximo} caracteres` });
    }
    maxLength(imovel.complemento, 60, { message: 'Use até 60 caracteres' });
    maxLength(imovel.descricao, 1000, { message: 'Use até 1000 caracteres' });

    validate(imovel.cep, formato(/^\d{5}-?\d{3}$/, 'Informe um CEP com 8 dígitos'));
    validate(imovel.quartos, formato(/^\d{1,9}$/, 'Informe um número inteiro, zero ou mais'));
    validate(imovel.valorAluguel, decimalPositivo(10));
    validate(imovel.areaM2, decimalPositivo(8));

    disabled(imovel.cidade, { when: ({ valueOf }) => !valueOf(imovel.uf) });
    validate(imovel.cidade, ({ value, valueOf }) => {
      const cidade = value().trim();
      const gravado = original();
      const lista = cidades();
      // A cidade já gravada continua valendo, mesmo escrita de outro jeito (RN32 da spec 002).
      const mantida = gravado?.cidade === cidade && gravado.uf === valueOf(imovel.uf);
      if (!cidade || mantida || lista === 'falhou') return undefined;
      if (lista === 'carregando') {
        return { kind: 'carregando', message: 'Aguarde a lista de cidades carregar' };
      }
      return lista.includes(cidade)
        ? undefined
        : { kind: 'lista', message: 'Escolha uma cidade da lista' };
    });

    validate(imovel.fotos, ({ value }) => {
      const fotos = value();
      // Só o imóvel anterior às fotos, que nunca teve nenhuma, pode continuar sem (RN14).
      if (!fotos.length && original()?.fotos.length !== 0) {
        return { kind: 'vazio', message: 'Inclua ao menos uma foto' };
      }
      if (fotos.length > MAXIMO_DE_FOTOS) {
        return { kind: 'limite', message: `Use até ${MAXIMO_DE_FOTOS} fotos` };
      }
      return fotos.some(({ erro }) => erro)
        ? { kind: 'arquivo', message: 'Remova as fotos recusadas para continuar' }
        : undefined;
    });
  });

const naoSoEspacos: FieldValidator<string> = ({ value }) =>
  value() && !value().trim() ? { kind: 'vazio', ...OBRIGATORIO } : undefined;

/** Campo vazio passa: se ele for obrigatório, quem avisa é o `required`. */
function formato(padrao: RegExp, message: string): FieldValidator<string> {
  return ({ value }) => {
    const texto = value().trim();
    return texto && !padrao.test(texto) ? { kind: 'formato', message } : undefined;
  };
}

function decimalPositivo(digitosInteiros: number): FieldValidator<string> {
  return ({ value }) => {
    const texto = value().trim();
    if (!texto) return undefined;

    const decimal = lerDecimal(texto);
    if (decimal === null) {
      return { kind: 'formato', message: 'Use vírgula para os centavos, como em 1.234,10' };
    }
    if (/^[0.]+$/.test(decimal)) {
      return { kind: 'zero', message: 'Informe um valor maior que zero' };
    }
    if (decimal.split('.')[0].length > digitosInteiros) {
      return { kind: 'limite', message: `Use até ${digitosInteiros} dígitos antes da vírgula` };
    }
    return undefined;
  };
}
