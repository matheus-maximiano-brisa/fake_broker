import { z } from 'zod';

const parameterName = z.string().trim().min(1);

export const templateBodySchema = z.object({
  name: z.string().trim().min(1, 'name obrigatorio'),
  text: z.string().min(1, 'text obrigatorio'),
  parameters: z.array(parameterName).optional(),
});

export const templateIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const templateListQuerySchema = z.object({
  search: z.string().trim().optional(),
});

export type TemplateBody = z.infer<typeof templateBodySchema>;
