import { z } from 'zod';

export const replyAsContactSchema = z.object({
  content: z.string().trim().min(1),
});

export const protocolIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ReplyAsContactInput = z.infer<typeof replyAsContactSchema>;
