import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';

/** sig = base64url(HMAC-SHA256(FILE_URL_SECRET, "<id>.<exp>")) */
function sign(id: string, exp: number): string {
  return createHmac('sha256', env.FILE_URL_SECRET).update(`${id}.${exp}`).digest('base64url');
}

/** Ultimo `exp` emitido por midia, para reassinaturas no mesmo segundo nao repetirem a URL. */
const lastExpById = new Map<string, number>();
const LAST_EXP_MAX_ENTRIES = 10_000;

/**
 * URL publica no formato do storage da Robbu: `{FILE_PUBLIC_BASE_URL}/v2/file/<id>?exp=..&sig=..`.
 * Reassinar a mesma midia mantem o caminho (dedup do chatiat-connect) e sempre muda `exp`/`sig`:
 * se ja houve assinatura no mesmo segundo, `exp` avanca 1 s alem da anterior.
 */
export function createSignedFileUrl(id: string, nowMs: number = Date.now()): string {
  const base = Math.floor(nowMs / 1000) + env.FILE_URL_TTL_SECONDS;
  const last = lastExpById.get(id);
  const exp = last !== undefined && last >= base ? last + 1 : base;

  lastExpById.delete(id); // reinsere no fim: o Map mantem ordem de insercao (descarte do mais antigo)
  lastExpById.set(id, exp);
  if (lastExpById.size > LAST_EXP_MAX_ENTRIES) {
    lastExpById.delete(lastExpById.keys().next().value as string);
  }

  return `${env.FILE_PUBLIC_BASE_URL}/v2/file/${id}?exp=${exp}&sig=${sign(id, exp)}`;
}

/** Valida assinatura e expiracao (exp em segundos unix, exclusivo). */
export function verifyFileSignature(
  id: string,
  exp: number | undefined,
  sig: string | undefined,
  nowMs: number = Date.now()
): boolean {
  if (exp === undefined || !sig || !Number.isSafeInteger(exp)) return false;
  if (exp <= Math.floor(nowMs / 1000)) return false;
  const expected = Buffer.from(sign(id, exp));
  const received = Buffer.from(sig);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
