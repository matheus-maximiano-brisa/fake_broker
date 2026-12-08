import { z } from 'zod';

/** Corpo plano PascalCase do /api/v1/redirect; `hashPessoa` pode vir como string opaca ou numero. */
export const redirectSchema = z.object({
  hashPessoa: z.union([z.string(), z.number()]).optional(),
  Name: z.string().default(''),
  CPFCNPJ: z.string().default(''),
  PhoneNumber: z.string().default(''),
  Email: z.string().default(''),
  ConversationSummary: z.string().refine((value) => value.trim() !== '', {
    message: 'ConversationSummary nao pode ser vazio',
  }),
});

export type RedirectInput = z.infer<typeof redirectSchema>;
