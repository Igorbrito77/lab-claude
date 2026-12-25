import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnuncioModule } from './anuncio/anuncio.module.js';
import { criarValidacao } from './comum/validacao.js';
import { ConversaModule } from './conversa/conversa.module.js';
import { opcoesDoBanco } from './database/opcoes.js';
import { ExemplosModule } from './exemplos/exemplos.module.js';
import { ImovelModule } from './imovel/imovel.module.js';
import { InteresseModule } from './interesse/interesse.module.js';
import { NotificacaoModule } from './notificacao/notificacao.module.js';
import { ProprietarioModule } from './proprietario/proprietario.module.js';
import { SaudeModule } from './saude/saude.module.js';
import type { ContextoGraphql } from './sessao/requisicao.js';
import { SessaoGuard } from './sessao/sessao.guard.js';
import { SessaoModule } from './sessao/sessao.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...opcoesDoBanco(),
        autoLoadEntities: true,
        migrationsRun: true,
      }),
    }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: 'schema.gql',
      sortSchema: true,
      // O padrão só entrega `req`, e o login precisa de `res` para gravar o cookie.
      context: ({ req, res }: ContextoGraphql) => ({ req, res }),
    }),
    SaudeModule,
    SessaoModule,
    ProprietarioModule,
    ImovelModule,
    AnuncioModule,
    InteresseModule,
    NotificacaoModule,
    ConversaModule,
    ExemplosModule,
  ],
  providers: [
    { provide: APP_PIPE, useFactory: criarValidacao },
    { provide: APP_GUARD, useClass: SessaoGuard },
  ],
})
export class AppModule {}
