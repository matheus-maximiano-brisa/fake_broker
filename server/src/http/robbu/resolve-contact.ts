import type { ContactRecord } from '../../services/contracts';
import { normalizeRawPhone } from '../../shared/phone';
import type { ContactsConversationsDeps } from './message.routes';

/**
 * Resolve o contato de redirect/finish: 1) `hashPessoa` numerico existente; 2) telefone normalizado.
 * Compartilhado por redirect.routes.ts e finish.routes.ts.
 */
export function resolveContact(
  contacts: ContactsConversationsDeps['contacts'],
  body: { hashPessoa?: string | number; PhoneNumber: string }
): ContactRecord | undefined {
  if (body.hashPessoa !== undefined && /^\d+$/.test(String(body.hashPessoa).trim())) {
    const byId = contacts.findById(Number(String(body.hashPessoa).trim()));
    if (byId) return byId;
  }
  if (body.PhoneNumber.replace(/\D/g, '') === '') return undefined;
  return contacts.findByPhone(normalizeRawPhone(body.PhoneNumber));
}
