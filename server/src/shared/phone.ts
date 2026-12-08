import { AppError } from './errors';

function digitsOf(value: string | number): string {
  return String(value).replace(/\D/g, '');
}

/** Concatena DDI + numero, mantendo apenas digitos (E.164 BR). */
export function normalizePhone(countryCode: string | number, phoneNumber: string | number): string {
  const phone = digitsOf(phoneNumber);
  if (!phone) {
    throw new AppError('VALIDATION_ERROR', 400, 'Telefone sem digitos');
  }
  return `${digitsOf(countryCode)}${phone}`;
}

/** Remove nao-digitos e prefixa 55 quando nao iniciar com 55 (heuristica simples). */
export function normalizeRawPhone(raw: string): string {
  const digits = digitsOf(raw);
  if (!digits) {
    throw new AppError('VALIDATION_ERROR', 400, 'Telefone sem digitos');
  }
  return digits.startsWith('55') ? digits : `55${digits}`;
}
