import { Injectable, signal } from '@angular/core';

const CHAVE = 'aluguel.interesses-enviados';

/**
 * Imóveis em que este navegador já enviou interesse. O visitante não tem login, então é assim que a tela
 * o reconhece na volta. Guarda só o id do imóvel, nenhum dado da pessoa. Quem recusa o pedido repetido
 * é a API.
 */
@Injectable({ providedIn: 'root' })
export class InteressesEnviados {
  private readonly imoveis = signal(ler());

  inclui(imovelId: string): boolean {
    return this.imoveis().has(imovelId);
  }

  incluir(imovelId: string): void {
    // Relê antes de gravar, para não perder o que outra aba guardou.
    this.imoveis.update((atuais) => new Set([...atuais, ...ler(), imovelId]));
    try {
      localStorage.setItem(CHAVE, JSON.stringify([...this.imoveis()]));
    } catch {
      // Navegador sem armazenamento: vale até recarregar a página.
    }
  }
}

function ler(): ReadonlySet<string> {
  try {
    const guardados: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return new Set(Array.isArray(guardados) ? guardados : []);
  } catch {
    return new Set();
  }
}
