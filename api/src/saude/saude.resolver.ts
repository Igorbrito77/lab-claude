import { Query, Resolver } from '@nestjs/graphql';
import { Saude } from './saude.model.js';
import { SaudeService } from './saude.service.js';

@Resolver(() => Saude)
export class SaudeResolver {
  constructor(private readonly saudeService: SaudeService) {}

  @Query(() => Saude)
  saude(): Promise<Saude> {
    return this.saudeService.verificar();
  }
}
