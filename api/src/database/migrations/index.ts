import type { MigrationInterface } from 'typeorm';
import { CriaImovel1798059988130 } from './1798059988130-CriaImovel.js';
import { CriaProprietarioESessao1798132719504 } from './1798132719504-CriaProprietarioESessao.js';
import { CriaFoto1798132933627 } from './1798132933627-CriaFoto.js';
import { CriaInteresse1798133131580 } from './1798133131580-CriaInteresse.js';
import { ImpedeInteresseRepetido1798135782263 } from './1798135782263-ImpedeInteresseRepetido.js';
import { MarcaInteresseLido1798137712587 } from './1798137712587-MarcaInteresseLido.js';
import { AcrescentaPerfilDoProprietario1798211000119 } from './1798211000119-AcrescentaPerfilDoProprietario.js';
import { CriaConversa1798233900840 } from './1798233900840-CriaConversa.js';
import { LiberaConversaDoImovel1798562339930 } from './1798562339930-LiberaConversaDoImovel.js';

/** Toda migration gerada precisa ser registrada aqui, em ordem cronológica. */
export const migrations: (new () => MigrationInterface)[] = [
  CriaImovel1798059988130,
  CriaProprietarioESessao1798132719504,
  CriaFoto1798132933627,
  CriaInteresse1798133131580,
  ImpedeInteresseRepetido1798135782263,
  MarcaInteresseLido1798137712587,
  AcrescentaPerfilDoProprietario1798211000119,
  CriaConversa1798233900840,
  LiberaConversaDoImovel1798562339930,
];
