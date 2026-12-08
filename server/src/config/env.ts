import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  DB_PATH: z.string().min(1, 'DB_PATH nao pode ser vazio').default('./data/fake-broker.db'),
  WEBHOOK_URL: z.string().default(''),
  WEBHOOK_SECRET: z.string().default(''),
  WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  FAKE_TOKEN: z.string().min(1, 'FAKE_TOKEN nao pode ser vazio').default('fake-broker-token'),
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
