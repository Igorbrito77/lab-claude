import { FieldValidator, maxLength, required, schema, validate } from '@angular/forms/signals';
import { escreverDecimal, formatarCep, lerDecimal } from '../../comum/formato';
import { DadosImovel, Imovel, TipoImovel } from '../imovel.model';

/** O que está nos campos da tela: tudo texto, como a pessoa digitou. */
export type DadosFormulario = Record<Exclude<keyof DadosImovel, 'tipo'>, string> & {
  tipo: TipoImovel | '';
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
  };
}

/** Só pode ser chamada com o formulário válido. */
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
  };
}

const OBRIGATORIO = { message: 'Campo obrigatório' };

/** Antecipa as regras da API para avisar cedo. Quem garante a regra é a API. */
export const regrasDoFormulario = schema<DadosFormulario>((imovel) => {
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
