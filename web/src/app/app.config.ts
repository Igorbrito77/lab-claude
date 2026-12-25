import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  Injector,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { ApolloLink, InMemoryCache } from '@apollo/client';
import { provideApollo } from 'apollo-angular';
import { HttpLink } from 'apollo-angular/http';
import { routes } from './app.routes';
import { linkDeSessaoEncerrada } from './sessao/sessao-encerrada';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(),
    provideApollo(() => ({
      link: ApolloLink.from([
        linkDeSessaoEncerrada(inject(Injector)),
        inject(HttpLink).create({ uri: '/graphql' }),
      ]),
      // A lista de fotos que chega da API substitui a anterior, sem juntar as duas.
      cache: new InMemoryCache({
        typePolicies: {
          Imovel: { fields: { fotos: { merge: false } } },
          Anuncio: { fields: { fotos: { merge: false } } },
        },
      }),
    })),
  ],
};
