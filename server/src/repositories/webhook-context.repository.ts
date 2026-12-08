import { db } from '../db/connection';
import type { ConversationStatus } from '../services/contracts';

export interface WebhookContext {
  contact: { id: number; name: string; phone: string; document: string; email: string };
  status: ConversationStatus | null;
}

interface Row {
  id: number;
  name: string;
  phone: string;
  document: string;
  email: string;
  status: ConversationStatus | null;
}

export const webhookContextRepository = {
  findByContactId(contactId: number): WebhookContext | undefined {
    const row = db
      .prepare(
        `SELECT c.id, c.name, c.phone, c.document, c.email, v.status
           FROM contacts c
           LEFT JOIN conversations v ON v.contact_id = c.id
          WHERE c.id = ?`
      )
      .get(contactId) as Row | undefined;
    if (!row) return undefined;
    const { status, ...contact } = row;
    return { contact, status };
  },
};
