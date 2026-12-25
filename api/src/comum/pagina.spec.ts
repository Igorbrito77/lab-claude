import { paginar, type Trecho } from './pagina.js';

describe('paginar', () => {
  const TUDO = Array.from({ length: 40 }, (_, indice) => indice);
  const buscarEm = (lista: number[]) =>
    vi.fn(({ skip, take }: Trecho) =>
      Promise.resolve(lista.slice(skip, skip + take)),
    );
  const pedir = (pagina: number, total: number, buscar = buscarEm(TUDO)) =>
    paginar(pagina, 16, () => Promise.resolve(total), buscar);

  it('divide sem repetir nem pular', async () => {
    const paginas = [
      await pedir(1, 40),
      await pedir(2, 40),
      await pedir(3, 40),
    ];

    expect(paginas.flatMap(({ itens }) => itens)).toEqual(TUDO);
    expect(paginas.map(({ itens }) => itens.length)).toEqual([16, 16, 8]);
    expect(paginas[1]).toMatchObject({ total: 40, pagina: 2, paginas: 3 });
  });

  it.each([
    [16, 1],
    [17, 2],
    [32, 2],
    [33, 3],
  ])('com %i itens, são %i páginas', async (total, paginas) => {
    expect((await pedir(1, total)).paginas).toBe(paginas);
  });

  it('RN07: depois da última, devolve a última, sem o banco pular além dela', async () => {
    const buscar = buscarEm(TUDO);

    expect(await pedir(999_999_999, 40, buscar)).toMatchObject({ pagina: 3 });
    expect(buscar).toHaveBeenCalledExactlyOnceWith({ skip: 32, take: 16 });
  });

  it('sem nada, é uma página vazia e nem busca', async () => {
    const buscar = buscarEm([]);

    expect(await pedir(4, 0, buscar)).toEqual({
      itens: [],
      total: 0,
      pagina: 1,
      paginas: 1,
    });
    expect(buscar).not.toHaveBeenCalled();
  });
});
