import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsOptional, Min } from 'class-validator';

const FORA_DO_ALCANCE = { message: 'Informe o número de uma mensagem' };

@ArgsType()
export class TrechoDaConversaArgs {
  @Field(() => Int, {
    nullable: true,
    description: 'Número da mais antiga que já se tem: traz as de antes dela',
  })
  @IsOptional()
  @Min(1, FORA_DO_ALCANCE)
  antesDe?: number | null;

  @Field(() => Int, {
    nullable: true,
    description:
      'Número da mais nova que já se tem, ou 0: traz as que vieram depois. Se vierem 30, pode haver mais',
  })
  @IsOptional()
  @Min(0, FORA_DO_ALCANCE)
  depoisDe?: number | null;
}
