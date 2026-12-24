import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Combobox } from './combobox';

describe('Combobox', () => {
  let fixture: ComponentFixture<Combobox>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Combobox);
    fixture.componentRef.setInput('rotulo', 'Cidade');
    fixture.componentRef.setInput('opcoes', ['Niterói', 'Nova Friburgo', 'Nova Iguaçu', 'Resende']);
    fixture.detectChanges();
  });

  const tela = () => fixture.nativeElement as HTMLElement;
  const campo = () => tela().querySelector('input')!;
  const opcoes = () =>
    [...tela().querySelectorAll('[role=option]')].map((opcao) => opcao.textContent!.trim());

  function digitar(texto: string): void {
    campo().value = texto;
    campo().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }
  function teclar(key: string): KeyboardEvent {
    const evento = new KeyboardEvent('keydown', { key, cancelable: true });
    campo().dispatchEvent(evento);
    fixture.detectChanges();
    return evento;
  }

  it('mostra a lista toda ao clicar, mesmo com um valor escolhido', () => {
    expect(opcoes()).toEqual([]);
    fixture.componentRef.setInput('value', 'Resende');
    campo().click();
    fixture.detectChanges();

    expect(opcoes()).toHaveLength(4);
    expect(campo().getAttribute('aria-expanded')).toBe('true');
  });

  it.each(['nova igu', 'IGUAÇU', ' nova  iguacu'])(
    'filtra "%s" sem acento nem maiúscula',
    (texto) => {
      digitar(texto);
      expect(opcoes()).toEqual(['Nova Iguaçu']);
    },
  );

  it('escolhe com o mouse e fecha a lista', () => {
    digitar('nova');
    tela().querySelectorAll<HTMLElement>('[role=option]')[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('Nova Iguaçu');
    expect(campo().value).toBe('Nova Iguaçu');
    expect(opcoes()).toEqual([]);
  });

  it('escolhe com o teclado sem enviar o formulário', () => {
    digitar('nova');
    teclar('ArrowDown');
    teclar('ArrowDown');
    const marcada = tela().querySelector('[aria-selected=true]')!;
    expect(marcada.textContent).toContain('Nova Iguaçu');
    expect(campo().getAttribute('aria-activedescendant')).toBe(marcada.id);

    expect(teclar('Enter').defaultPrevented).toBe(true);
    expect(fixture.componentInstance.value()).toBe('Nova Iguaçu');
    expect(opcoes()).toEqual([]);
  });

  it('a seta para cima começa pela última opção, e Esc fecha', () => {
    teclar('ArrowUp');
    expect(tela().querySelector('[aria-selected=true]')!.textContent).toContain('Resende');
    teclar('Escape');
    expect(opcoes()).toEqual([]);
  });

  it('ao sair, corrige a escrita de um nome que está na lista e mantém o que não está', () => {
    digitar('nova iguacu');
    campo().dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.value()).toBe('Nova Iguaçu');

    digitar('Atlântida');
    campo().dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.value()).toBe('Atlântida');
  });
});
