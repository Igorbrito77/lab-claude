import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CepService } from './cep.service';

describe('CepService', () => {
  let http: HttpTestingController;
  let servico: CepService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    servico = TestBed.inject(CepService);
  });

  afterEach(() => vi.useRealTimers());

  // Respostas como o ViaCEP devolve.
  const SE = {
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    complemento: 'lado ímpar',
    bairro: 'Sé',
    localidade: 'São Paulo',
    uf: 'SP',
    ibge: '3550308',
  };

  it('devolve o endereço e consulta cada CEP uma vez só', async () => {
    const endereco = { logradouro: 'Praça da Sé', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP' };
    const primeira = firstValueFrom(servico.buscar('01001000'));
    http.expectOne('https://viacep.com.br/ws/01001000/json/').flush(SE);

    await expect(primeira).resolves.toEqual(endereco);
    await expect(firstValueFrom(servico.buscar('01001000'))).resolves.toEqual(endereco);
    http.verify();
  });

  it('CA07: CEP inexistente não é falha', async () => {
    const resultado = firstValueFrom(servico.buscar('99999999'));
    http.expectOne('https://viacep.com.br/ws/99999999/json/').flush({ erro: 'true' });

    await expect(resultado).resolves.toBeNull();
  });

  it('CA08: desiste depois de 5 segundos e tenta de novo no próximo pedido', async () => {
    vi.useFakeTimers();
    const resultado = expect(firstValueFrom(servico.buscar('01001000'))).rejects.toThrow(/Timeout/);
    http.expectOne(() => true);
    await vi.advanceTimersByTimeAsync(5000);
    await resultado;

    servico.buscar('01001000').subscribe();
    http.expectOne(() => true).flush(SE);
  });
});
