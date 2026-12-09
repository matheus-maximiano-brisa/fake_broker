import path from 'node:path';
import type { NextFunction, Response } from 'express';
import { mediaNotFound } from '../services/media.service';

/**
 * Envia um arquivo de MEDIA_DIR com Range/206, HEAD e ETag (via `send`). Nunca redireciona.
 * Usado pela rota publica `/v2/file/:id` (content-type "como a Robbu") e pela admin `/admin/media/:id`
 * (content-type real). `Content-Type` definido antes: o `send` nao o sobrescreve pela extensao.
 */
export function sendMediaFile(
  res: Response,
  next: NextFunction,
  filePath: string,
  contentType: string
): void {
  res.setHeader('Content-Type', contentType);
  // `root` faz o `send` checar dotfiles so no nome do arquivo, e nao no caminho de MEDIA_DIR
  // (ex.: repositorio em `.internal/`); o id validado por regex ja impede path traversal.
  const options = { root: path.dirname(filePath), dotfiles: 'deny' as const };
  res.sendFile(path.basename(filePath), options, (err?: NodeJS.ErrnoException) => {
    if (!err) return;
    // Arquivo apagado entre a checagem e o envio.
    if (err.code === 'ENOENT' && !res.headersSent) {
      res.removeHeader('Content-Type');
      next(mediaNotFound());
      return;
    }
    // Cliente abortou o download: nada a responder.
    if (err.code === 'ECONNABORTED' || res.headersSent) return;
    next(err);
  });
}
