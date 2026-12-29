import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form, FormField } from '@angular/forms/signals';
import { Campo } from './campo';
import { textoObrigatorio } from './regras';

@Component({
  imports: [Campo, FormField],
  template: `
    <app-campo rotulo="Nome" [campo]="formulario.nome">
      <input [formField]="formulario.nome" />
    </app-campo>
  `,
})
class Tela {
  readonly formulario = form(signal({ nome: '' }), ({ nome }) => textoObrigatorio(nome, 120));
}

describe('Campo', () => {
  let fixture: ComponentFixture<Tela>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Tela);
    fixture.detectChanges();
  });

  const erro = () => {
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('.erro')?.textContent ?? '';
  };
  const sairDoCampo = () =>
    (fixture.nativeElement as HTMLElement).querySelector('input')!.dispatchEvent(new Event('blur'));
  const mouse = (evento: string, opcoes: MouseEventInit = {}) =>
    document.body.dispatchEvent(new MouseEvent(evento, { bubbles: true, ...opcoes }));

  it('mostra o erro assim que a pessoa sai do campo pelo teclado', () => {
    expect(erro()).toBe('');
    sairDoCampo();
    expect(erro()).toBe('Campo obrigatório');
  });

  it.each([
    ['ao soltar', 'mouseup', {}],
    ['depois de arrastar um link', 'dragend', {}],
    ['ao mover, se o navegador não avisou que soltou', 'mousemove', { buttons: 0 }],
    ['ao usar o teclado, no mesmo caso', 'keydown', {}],
  ])('com o mouse, o erro espera: aparece %s', (_, evento, opcoes) => {
    mouse('mousedown');
    sairDoCampo();
    expect(erro()).toBe('');
    // Tremer a mão com o botão apertado não é soltar.
    mouse('mousemove', { buttons: 1 });
    expect(erro()).toBe('');

    mouse(evento, opcoes);
    expect(erro()).toBe('Campo obrigatório');
  });

  it('o erro que já estava à vista também não some com o mouse apertado', () => {
    sairDoCampo();
    expect(erro()).toBe('Campo obrigatório');

    mouse('mousedown');
    fixture.componentInstance.formulario.nome().value.set('Rita');
    expect(erro()).toBe('Campo obrigatório');
    mouse('mouseup');
    expect(erro()).toBe('');
  });

  it('o botão direito não prende o erro', () => {
    mouse('mousedown', { button: 2 });
    sairDoCampo();
    expect(erro()).toBe('Campo obrigatório');
  });
});
