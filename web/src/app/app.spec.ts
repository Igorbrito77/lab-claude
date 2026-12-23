import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  it('mostra o nome do sistema no cabeçalho', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('header')?.textContent).toContain('Aluguel de imóveis');
  });
});
