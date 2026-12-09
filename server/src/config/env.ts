import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  DB_PATH: z.string().min(1, 'DB_PATH nao pode ser vazio').default('./data/fake-broker.db'),
  WEBHOOK_URL: z.string().default(''),
  WEBHOOK_SECRET: z.string().default(''),
  WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  FAKE_TOKEN: z.string().min(1, 'FAKE_TOKEN nao pode ser vazio').default('fake-broker-token'),
  // Midia (MSIB-3234): bytes em disco, URL publica assinada no formato da Robbu.
  MEDIA_DIR: z.string().min(1, 'MEDIA_DIR nao pode ser vazio').default('/tmp/audio'),
  FILE_PUBLIC_BASE_URL: z
    .string()
    .url('FILE_PUBLIC_BASE_URL deve ser uma URL')
    .refine((value) => /^https?:\/\//i.test(value), 'FILE_PUBLIC_BASE_URL deve ser http ou https')
    .transform((value) => value.replace(/\/+$/, ''))
    .default('http://fake-broker-server:8080'),
  // Padrao fixo de dev para os links sobreviverem a reinicios.
  FILE_URL_SECRET: z
    .string()
    .min(1, 'FILE_URL_SECRET nao pode ser vazio')
    .default('fake-broker-file-url-secret'),
  FILE_URL_TTL_SECONDS: z.coerce.number().int().positive().default(86400),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuracao de ambiente invalida - ${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export type Env = typeof env;
