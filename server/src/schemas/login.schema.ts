import { z } from 'zod';

/** Credenciais exigidas como string; os valores nao sao verificados (login simulado). */
export const loginSchema = z.object({
  Company: z.string(),
  Username: z.string(),
  Password: z.string(),
});

export type LoginInput = z.infer<typeof loginSchema>;
