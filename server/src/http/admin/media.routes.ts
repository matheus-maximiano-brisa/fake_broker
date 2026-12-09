import { Router } from 'express';
import { mediaIdParamsSchema, type MediaIdParams } from '../../schemas/media.schema';
import { mediaService } from '../../services/media.service';
import { validate } from '../middlewares/validate';
import { sendMediaFile } from '../send-media-file';

export const router = Router();

/** Arquivo para a UI tocar/baixar: sem assinatura, com o content-type real (Range suportado). */
router.get('/media/:id', validate({ params: mediaIdParamsSchema }), (req, res, next) => {
  const { id } = req.params as MediaIdParams;
  const { media, filePath } = mediaService.resolveFile(id);
  sendMediaFile(res, next, filePath, media.mimeType);
});
