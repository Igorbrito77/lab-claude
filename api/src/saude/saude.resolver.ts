import { Query, Resolver } from '@nestjs/graphql';
import { Publico } from '../sessao/sessao.guard.js';
import { Saude } from './saude.model.js';
import { SaudeService } from './saude.service.js';

@Resolver(() => Saude)
export class SaudeResolver {
  constructor(private readonly saudeService: SaudeService) {}

  @Publico()
  @Query(() => Saude)
  saude(): Promise<Saude> {
    return this.saudeService.verificar();
  }
}
