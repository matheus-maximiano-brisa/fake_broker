import { z } from 'zod';
import { normalizeRawPhone } from '../shared/phone';

const phoneSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    if (!/\d/.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Telefone sem digitos' });
      return z.NEVER;
    }
    return normalizeRawPhone(value);
  });

export const createContactSchema = z.object({
  name: z.string().trim().min(1),
  phone: phoneSchema,
  document: z.string().trim().default(''),
  email: z.string().trim().default(''),
});

export const updateContactSchema = z.object({
  name: z.string().trim().min(1).optional(),
  phone: phoneSchema.optional(),
  document: z.string().trim().optional(),
  email: z.string().trim().optional(),
});

export const contactIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listContactsQuerySchema = z.object({
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  id: z.coerce.number().int().positive().optional(),
});

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
