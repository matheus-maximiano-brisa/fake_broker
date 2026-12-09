import { Router } from 'express';
import {
  mediaIdParamsSchema,
  signedFileQuerySchema,
  type MediaIdParams,
  type SignedFileQuery,
} from '../../schemas/media.schema';
import { mediaService, type MediaService } from '../../services/media.service';
import { AppError } from '../../shared/errors';
import { robbuContentType } from '../../shared/ogg-opus';
import { verifyFileSignature } from '../../shared/signed-url';
import { validate } from '../middlewares/validate';
import { sendMediaFile } from '../send-media-file';

export interface FilesDeps {
  media: Pick<MediaService, 'resolveFile'>;
}

/** Imita o storage da Robbu: rota publica (sem Bearer), protegida pela assinatura HMAC. */
export function createFilesRouter(deps?: Partial<FilesDeps>): Router {
  const router = Router();
  const getDeps = (): FilesDeps => ({ media: mediaService, ...deps });

  router.get(
    '/v2/file/:id',
    validate({ params: mediaIdParamsSchema, query: signedFileQuerySchema }),
    (req, res, next) => {
      const { id } = req.params as MediaIdParams;
      const { exp, sig } = req.query as SignedFileQuery;
      if (!verifyFileSignature(id, exp, sig)) {
        throw new AppError('INVALID_FILE_SIGNATURE', 403, 'Assinatura invalida ou expirada');
      }
      const { media, filePath } = getDeps().media.resolveFile(id);
      sendMediaFile(res, next, filePath, robbuContentType(media.mimeType));
    }
  );

  return router;
}

export const router = createFilesRouter();
