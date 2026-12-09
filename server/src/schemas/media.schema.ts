import { z } from 'zod';

/** `id` opaco da midia: UUID sem hifens (hex de 32 chars). A regex tambem impede path traversal. */
export const mediaIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/, 'id de midia invalido'),
});

/**
 * Query da URL assinada. Valores ausentes ou malformados viram `undefined` para a rota responder
 * `403` (como o storage da Robbu), e nao `400`.
 */
export const signedFileQuerySchema = z.object({
  exp: z.coerce.number().int().optional().catch(undefined),
  sig: z.string().optional().catch(undefined),
});

export type MediaIdParams = z.infer<typeof mediaIdParamsSchema>;
export type SignedFileQuery = z.infer<typeof signedFileQuerySchema>;

/** Tipo da midia enviada como contato: AUDIO exige Ogg Opus valido; FILE aceita qualquer conteudo. */
export const mediaKindSchema = z.enum(['AUDIO', 'FILE']);

export const sendMediaQuerySchema = z.object({ kind: mediaKindSchema });

export const mediaContactIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const mediaMessageIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type SendMediaQuery = z.infer<typeof sendMediaQuerySchema>;
export type MediaContactIdParams = z.infer<typeof mediaContactIdParamsSchema>;
export type MediaMessageIdParams = z.infer<typeof mediaMessageIdParamsSchema>;
