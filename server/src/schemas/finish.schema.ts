import { z } from 'zod';

/** Corpo plano PascalCase do /api/v1/finish (sem ConversationSummary). */
export const finishSchema = z.object({
  hashPessoa: z.union([z.string(), z.number()]).optional(),
  Name: z.string().default(''),
  CPFCNPJ: z.string().default(''),
  PhoneNumber: z.string().default(''),
  Email: z.string().default(''),
});

export type FinishInput = z.infer<typeof finishSchema>;
