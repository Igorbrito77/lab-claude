import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApolloTestingController, ApolloTestingModule } from 'apollo-angular/testing';
import { IMOVEL } from '../imovel.exemplo';
import { Imovel } from '../imovel.model';
import { CADASTRAR_IMOVEL, EDITAR_IMOVEL } from '../imoveis.mutation';
import { IMOVEL_POR_ID } from '../imoveis.query';
import { FormularioImovel } from './formulario-imovel';

const OBRIGATORIOS = {
  Tipo: 'CASA',
  'Valor do aluguel (R$)': '1.234,10',
  CEP: '01000-000',
  Logradouro: 'Rua São João',
  Número: '10',
  Bairro: 'Centro',
  Cidade: 'São Paulo',
  UF: 'SP',
};

describe('FormularioImovel', () => {
  let api: ApolloTestingController;
  let fixture: ComponentFixture<FormularioImovel>;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioImovel, ApolloTestingModule],
      providers: [provideRouter([])],
    }).compileComponents();
    api = TestBed.inject(ApolloTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(FormularioImovel);
  });

  afterEach(() => {
    try {
      api.verify();
    } finally {
      // Sem isto, um teste que falha aqui derruba os seguintes.
      TestBed.resetTestingModule();
    }
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const botaoSalvar = () => tela().querySelector<HTMLButtonElement>('button[type=submit]')!;

  const ate = (conferir: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      conferir();
    });

  const campo = (rotulo: string) =>
    [...tela().querySelectorAll<HTMLElement>('app-campo')].find((elemento) =>
      elemento.querySelector('.rotulo')!.textContent!.trim().startsWith(rotulo),
    )!;
  const controle = (rotulo: string) =>
    campo(rotulo).querySelector<HTMLInputElement>('input, select, textarea')!;
  const erroDe = (rotulo: string) => campo(rotulo).querySelector('.erro')?.textContent ?? '';

  function preencher(valores: Record<string, string>): void {
    for (const [rotulo, valor] of Object.entries(valores)) {
      const elemento = controle(rotulo);
      elemento.value = valor;
      elemento.dispatchEvent(new Event('input', { bubbles: true }));
      elemento.dispatchEvent(new Event('change', { bubbles: true }));
    }
    fixture.detectChanges();
  }

  function salvar(): void {
    botaoSalvar().click();
    fixture.detectChanges();
  }

  const recusa = (codigo: string, message: string, extra: object = {}) => ({
    errors: [{ message, extensions: { originalError: { codigo, message, ...extra } } }],
  });

  describe('cadastro', () => {
    beforeEach(() => fixture.detectChanges());

    it('CA01: envia os dados e volta para a lista', async () => {
      preencher({ ...OBRIGATORIOS, Quartos: '2', Área: '72,5' });
      salvar();

      const pedido = api.expectOne(CADASTRAR_IMOVEL);
      expect(pedido.operation.variables).toEqual({
        dados: {
          tipo: 'CASA',
          cep: '01000-000',
          logradouro: 'Rua São João',
          numero: '10',
          complemento: null,
          bairro: 'Centro',
          cidade: 'São Paulo',
          uf: 'SP',
          valorAluguel: '1234.10',
          quartos: 2,
          areaM2: '72.5',
          descricao: null,
        },
      });
      expect(navegar).not.toHaveBeenCalled();
      pedido.flushData({ cadastrarImovel: IMOVEL });
      await ate(() => expect(navegar).toHaveBeenCalledWith('/imoveis'));
    });

    it('CA02: logradouro só com espaços mostra o motivo e não envia', () => {
      preencher({ ...OBRIGATORIOS, Logradouro: '   ' });
      salvar();

      expect(erroDe('Logradouro')).toBe('Campo obrigatório');
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('não acusa erro antes de a pessoa mexer, e acusa todos ao salvar', () => {
      expect(tela().querySelectorAll('.erro')).toHaveLength(0);
      salvar();

      for (const rotulo of Object.keys(OBRIGATORIOS)) {
        expect(erroDe(rotulo), rotulo).toBe('Campo obrigatório');
      }
      expect(erroDe('Complemento')).toBe('');
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it.each([
      ['Valor do aluguel', '1234.10', 'Use vírgula para os centavos, como em 1.234,10'],
      ['Valor do aluguel', '0,00', 'Informe um valor maior que zero'],
      ['Valor do aluguel', '10000000000', 'Use até 10 dígitos antes da vírgula'],
      ['CEP', '0100-000', 'Informe um CEP com 8 dígitos'],
      ['Quartos', '-1', 'Informe um número inteiro, zero ou mais'],
      ['Quartos', '1,5', 'Informe um número inteiro, zero ou mais'],
      ['Área', '0', 'Informe um valor maior que zero'],
      ['Número', '12345678901', 'Use até 10 caracteres'],
    ])('recusa %s = %s', (rotulo, valor, mensagem) => {
      preencher({ ...OBRIGATORIOS });
      preencher({ [rotulo]: valor });
      salvar();

      expect(erroDe(rotulo)).toBe(mensagem);
      api.expectNone(CADASTRAR_IMOVEL);
    });

    it('CA06: mostra a orientação de reativar e mantém o que foi digitado', async () => {
      const mensagem = 'Este endereço já está cadastrado em um imóvel inativo. Reative-o.';
      preencher(OBRIGATORIOS);
      salvar();
      api
        .expectOne(CADASTRAR_IMOVEL)
        .flush(recusa('ENDERECO_DUPLICADO', mensagem, { imovelInativo: true }));

      await ate(() => expect(texto()).toContain(mensagem));
      expect(controle('Logradouro').value).toBe('Rua São João');
      expect(botaoSalvar().disabled).toBe(false);
      expect(navegar).not.toHaveBeenCalled();
    });

    it('RN02: mostra no campo o erro que só a API percebeu', async () => {
      preencher(OBRIGATORIOS);
      salvar();
      const campos = [{ campo: 'cidade', mensagem: 'Cidade recusada' }];
      api.expectOne(CADASTRAR_IMOVEL).flush(recusa('DADOS_INVALIDOS', 'Confira', { campos }));

      await ate(() => expect(erroDe('Cidade')).toBe('Cidade recusada'));
      preencher({ Cidade: 'Campinas' });
      expect(erroDe('Cidade')).toBe('');
    });

    it('não envia duas vezes enquanto salva', async () => {
      preencher(OBRIGATORIOS);
      salvar();
      expect(botaoSalvar().disabled).toBe(true);
      expect(botaoSalvar().textContent).toContain('Salvando');
      tela()
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));

      api.expectOne(CADASTRAR_IMOVEL).networkError(new Error('sem conexão'));
      await ate(() => expect(texto()).toContain('Não foi possível falar com o servidor'));
      expect(botaoSalvar().disabled).toBe(false);
    });
  });

  describe('edição', () => {
    async function abrir(imovel: Imovel): Promise<void> {
      fixture.componentRef.setInput('id', imovel.id);
      await ate(() => {
        const pedido = api.expectOne(IMOVEL_POR_ID);
        expect(pedido.operation.variables).toEqual({ id: imovel.id });
        pedido.flushData({ imovel });
      });
      await ate(() => expect(texto()).not.toContain('Carregando'));
    }

    it('CA09: abre preenchido e envia todos os dados com o novo valor', async () => {
      await abrir(IMOVEL);
      expect(controle('Tipo').value).toBe('APARTAMENTO');
      expect(controle('CEP').value).toBe('01000-000');
      expect(controle('Valor do aluguel').value).toBe('1234,10');
      expect(controle('UF').value).toBe('SP');
      expect(controle('Quartos').value).toBe('2');

      preencher({ 'Valor do aluguel': '1.500' });
      salvar();
      const pedido = api.expectOne(EDITAR_IMOVEL);
      expect(pedido.operation.variables).toEqual({
        id: 'a1',
        dados: {
          tipo: 'APARTAMENTO',
          cep: '01000-000',
          logradouro: 'Rua São João',
          numero: '10',
          complemento: 'Apto 2',
          bairro: 'Centro',
          cidade: 'São Paulo',
          uf: 'SP',
          valorAluguel: '1500',
          quartos: 2,
          areaM2: '72.50',
          descricao: null,
        },
      });
      pedido.flushData({ editarImovel: IMOVEL });
      await ate(() => expect(navegar).toHaveBeenCalledWith('/imoveis'));
    });

    it('CA10: avisa que o endereço é de outro imóvel', async () => {
      await abrir(IMOVEL);
      preencher({ Número: '20' });
      salvar();
      api
        .expectOne(EDITAR_IMOVEL)
        .flush(recusa('ENDERECO_DUPLICADO', 'Este endereço já está cadastrado.'));

      await ate(() => expect(texto()).toContain('Este endereço já está cadastrado.'));
      expect(controle('Número').value).toBe('20');
    });

    it('RN10: imóvel inativo mostra o aviso no lugar do formulário', async () => {
      await abrir({ ...IMOVEL, ativo: false });

      expect(texto()).toContain('Este imóvel está inativo. Reative-o');
      expect(tela().querySelector('form')).toBeNull();
    });

    it('avisa quando o imóvel não existe', async () => {
      fixture.componentRef.setInput('id', 'nao-existe');
      await ate(() =>
        api
          .expectOne(IMOVEL_POR_ID)
          .flush(recusa('IMOVEL_NAO_ENCONTRADO', 'Imóvel não encontrado.')),
      );

      await ate(() => expect(texto()).toContain('Imóvel não encontrado.'));
      expect(tela().querySelector('form')).toBeNull();
    });
  });
});
