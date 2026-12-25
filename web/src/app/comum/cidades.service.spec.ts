import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CidadesService } from './cidades.service';

describe('CidadesService', () => {
  let http: HttpTestingController;
  let servico: CidadesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    servico = TestBed.inject(CidadesService);
  });

  afterEach(() => vi.useRealTimers());

  const pedido = (uf: string) => http.expectOne((req) => req.url.endsWith(`/${uf}/municipios`));

  it('devolve os nomes em ordem alfabética e consulta cada UF uma vez só', async () => {
    const primeira = firstValueFrom(servico.listar('AC'));
    pedido('AC').flush([{ nome: 'Xapuri' }, { nome: 'Acrelândia' }, { nome: 'Brasiléia' }]);

    await expect(primeira).resolves.toEqual(['Acrelândia', 'Brasiléia', 'Xapuri']);
    await expect(firstValueFrom(servico.listar('AC'))).resolves.toHaveLength(3);
    http.verify();
  });

  it('desiste depois de 5 segundos e tenta de novo no próximo pedido', async () => {
    vi.useFakeTimers();
    const resultado = expect(firstValueFrom(servico.listar('AC'))).rejects.toThrow(/Timeout/);
    pedido('AC');
    await vi.advanceTimersByTimeAsync(5000);
    await resultado;

    servico.listar('AC').subscribe();
    pedido('AC').flush([{ nome: 'Xapuri' }]);
  });

  it('lista vazia é falha, para o campo não ficar sem saída', async () => {
    const resultado = firstValueFrom(servico.listar('AC'));
    pedido('AC').flush([]);
    await expect(resultado).rejects.toThrow('não devolveu cidades');
  });
});
