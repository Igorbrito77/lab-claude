import {
  Catch,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { Proprietario } from '../proprietario/proprietario.entity.js';
import { ProprietarioLogado, Publico } from '../sessao/sessao.guard.js';
import { FotoInvalida, FotoNaoEncontrada } from './foto.erros.js';
import { FotoService } from './foto.service.js';

const MEGABYTES = 5;

const idDeFoto = new ParseUUIDPipe({
  exceptionFactory: () => new FotoNaoEncontrada(),
});

/** O upload é interrompido pelo multer, que responde sem o código que o front espera. */
@Catch(PayloadTooLargeException)
class FotoGrandeDemais implements ExceptionFilter {
  catch(_erro: PayloadTooLargeException, host: ArgumentsHost): void {
    const recusa = new FotoInvalida(
      `Use uma foto de até ${MEGABYTES} MB.`,
      HttpStatus.PAYLOAD_TOO_LARGE,
    );
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(recusa.getStatus())
      .json(recusa.getResponse());
  }
}

/** Arquivo não passa pelo GraphQL: aqui a foto entra e sai como um arquivo comum. */
@Controller('fotos')
export class FotoController {
  constructor(private readonly fotoService: FotoService) {}

  @Post()
  @UseFilters(FotoGrandeDemais)
  @UseInterceptors(
    FileInterceptor('foto', {
      limits: { files: 1, fileSize: MEGABYTES * 1024 * 1024 },
    }),
  )
  async enviar(
    @ProprietarioLogado() { id: donoId }: Proprietario,
    @UploadedFile() arquivo?: { buffer: Buffer },
  ): Promise<{ id: string; url: string }> {
    const { id, url } = await this.fotoService.receber(donoId, arquivo?.buffer);
    return { id, url };
  }

  @Publico()
  @Get(':id')
  async abrir(
    @Param('id', idDeFoto) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { tipo, arquivo } = await this.fotoService.abrir(id);
    // O conteúdo de um id nunca muda. O nosniff impede o navegador de tratar o arquivo como outra coisa.
    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(arquivo, { type: tipo });
  }
}
