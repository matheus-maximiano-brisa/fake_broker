import { z } from 'zod';

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export const webhookSettingsSchema = z.object({
  url: z
    .string()
    .trim()
    .refine((value) => value === '' || isHttpUrl(value), 'URL deve ser http(s) valida ou vazia'),
  secret: z.string().optional(),
});

export type WebhookSettingsInput = z.infer<typeof webhookSettingsSchema>;
