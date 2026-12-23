import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { criarValidacao } from './comum/validacao.js';
import { opcoesDoBanco } from './database/opcoes.js';
import { ImovelModule } from './imovel/imovel.module.js';
import { SaudeModule } from './saude/saude.module.js';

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
    }),
    SaudeModule,
    ImovelModule,
  ],
  providers: [{ provide: APP_PIPE, useFactory: criarValidacao }],
})
export class AppModule {}
