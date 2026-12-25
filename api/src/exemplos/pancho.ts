import { TipoImovel } from '../imovel/tipo-imovel.enum.js';
import type { ProprietarioDeExemplo } from './proprietario-de-exemplo.js';

/** Sem candidatos, para mostrar também a tela vazia. */
export const PANCHO: ProprietarioDeExemplo = {
  nome: 'Pancho',
  // O mesmo e-mail está na migration CriaProprietarioESessao, que passa os imóveis antigos para ele.
  email: 'pancho@example.com',
  diasDeCadastro: 0,
  imoveis: [
    {
      tipo: TipoImovel.TERRENO,
      cep: '35620000',
      logradouro: 'Estrada do Exemplo',
      numero: 'S/N',
      bairro: 'Zona Rural',
      cidade: 'Abaeté',
      uf: 'MG',
      valorAluguel: '850.00',
      areaM2: '1200.00',
      descricao:
        'Terreno plano e gramado, com muro em um dos lados e acesso por estrada de terra. Bom para horta ou criação.',
      fotos: ['terreno-1.jpg', 'terreno-2.jpg'],
    },
    {
      tipo: TipoImovel.SALA_COMERCIAL,
      cep: '30130000',
      logradouro: 'Avenida do Exemplo',
      numero: '500',
      complemento: 'Sala 804',
      bairro: 'Centro',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      valorAluguel: '2100.00',
      areaM2: '48.00',
      descricao:
        'Sala clara, já com mesas e cadeiras. Prédio com elevador e portaria.',
      fotos: ['sala-1.jpg', 'sala-2.jpg'],
    },
    {
      tipo: TipoImovel.APARTAMENTO,
      cep: '22000000',
      logradouro: 'Rua do Exemplo',
      numero: '120',
      complemento: 'Apto 302',
      bairro: 'Copacabana',
      cidade: 'Rio de Janeiro',
      uf: 'RJ',
      valorAluguel: '4350.50',
      quartos: 2,
      areaM2: '78.50',
      descricao:
        'Apartamento mobiliado, a três quadras da praia. Sala com piso de madeira e cozinha equipada.',
      fotos: ['apartamento-1.jpg', 'apartamento-2.jpg', 'apartamento-3.jpg'],
    },
    {
      tipo: TipoImovel.APARTAMENTO,
      cep: '01310000',
      logradouro: 'Rua do Exemplo',
      numero: '45',
      complemento: 'Kitnet 12',
      bairro: 'Bela Vista',
      cidade: 'São Paulo',
      uf: 'SP',
      valorAluguel: '1980.00',
      quartos: 1,
      areaM2: '31.00',
      descricao:
        'Kitnet reformada, com parede de tijolos aparentes, perto do metrô. Ideal para uma pessoa.',
      fotos: ['kitnet-1.jpg', 'kitnet-2.jpg'],
    },
    {
      tipo: TipoImovel.CASA,
      cep: '88000000',
      logradouro: 'Rua do Exemplo',
      numero: '77',
      bairro: 'Campeche',
      cidade: 'Florianópolis',
      uf: 'SC',
      valorAluguel: '5600.00',
      quartos: 3,
      areaM2: '165.00',
      descricao:
        'Casa com quintal gramado e muito verde em volta, piso de madeira e quartos amplos. Aceita animais.',
      fotos: ['casa-1.jpg', 'casa-2.jpg', 'casa-3.jpg'],
    },
  ],
};
