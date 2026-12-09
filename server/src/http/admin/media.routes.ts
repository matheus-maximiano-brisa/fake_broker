import express, { Router, type RequestHandler } from 'express';
import {
  mediaContactIdParamsSchema,
  mediaIdParamsSchema,
  mediaMessageIdParamsSchema,
  sendMediaQuerySchema,
  type MediaContactIdParams,
  type MediaIdParams,
  type MediaMessageIdParams,
  type SendMediaQuery,
} from '../../schemas/media.schema';
import { MEDIA_MAX_BYTES, mediaService } from '../../services/media.service';
import { messageService } from '../../services/message.service';
import { AppError } from '../../shared/errors';
import { validate } from '../middlewares/validate';
import { sendMediaFile } from '../send-media-file';

export const router = Router();

const rawParser = express.raw({ type: () => true, limit: MEDIA_MAX_BYTES });

/** Corpo binario cru so nesta rota (app.ts tem apenas express.json); excesso vira 413 do dominio. */
const rawMediaBody: RequestHandler = (req, res, next) => {
  rawParser(req, res, (err?: unknown) => {
    if ((err as { type?: string } | undefined)?.type === 'entity.too.large') {
      next(new AppError('MEDIA_TOO_LARGE', 413, 'Arquivo excede o limite de 5 MB'));
      return;
    }
    next(err);
  });
};

/** Arquivo para a UI tocar/baixar: sem assinatura, com o content-type real (Range suportado). */
router.get('/media/:id', validate({ params: mediaIdParamsSchema }), (req, res, next) => {
  const { id } = req.params as MediaIdParams;
  const { media, filePath } = mediaService.resolveFile(id);
  sendMediaFile(res, next, filePath, media.mimeType);
});

/** Resposta do contato com midia: corpo binario, `kind` na query (AUDIO exige Ogg Opus). */
router.post(
  '/contacts/:id/messages/media',
  validate({ params: mediaContactIdParamsSchema, query: sendMediaQuerySchema }),
  rawMediaBody,
  async (req, res) => {
    const { id } = req.params as unknown as MediaContactIdParams;
    const { kind } = req.query as unknown as SendMediaQuery;
    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const result = await messageService.replyWithMedia(id, bytes, kind);
    res.status(201).json(result);
  }
);

/** Reenvia o webhook da mesma midia (nova assinatura), sem nova mensagem. */
router.post(
  '/messages/:id/redeliver',
  validate({ params: mediaMessageIdParamsSchema }),
  async (req, res) => {
    const { id } = req.params as unknown as MediaMessageIdParams;
    res.json(await messageService.redeliver(id));
  }
);
