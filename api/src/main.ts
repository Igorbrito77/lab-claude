import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { CargaInicialService } from './exemplos/carga-inicial.service.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.get(CargaInicialService).executar(process.env.SENHA_PANCHO);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
