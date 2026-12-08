import { db } from '../db/connection';
import type { ConversationStatus } from '../services/contracts';

export interface ConversationRecord {
  id: number;
  contactId: number;
  status: ConversationStatus;
  redirectSummary: string | null;
  updatedAt: string;
}

interface ConversationRow {
  id: number;
  contact_id: number;
  status: ConversationStatus;
  redirect_summary: string | null;
  updated_at: string;
}

function toRecord(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    contactId: row.contact_id,
    status: row.status,
    redirectSummary: row.redirect_summary,
    updatedAt: row.updated_at,
  };
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export const conversationRepository = {
  findByContactId(contactId: number): ConversationRecord | undefined {
    const row = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(contactId) as
      ConversationRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  insert(contactId: number): number {
    const result = db.prepare('INSERT INTO conversations (contact_id) VALUES (?)').run(contactId);
    return Number(result.lastInsertRowid);
  },

  setRedirected(id: number, summary: string): void {
    db.prepare(
      `UPDATE conversations SET status = 'REDIRECIONADA', redirect_summary = ?, updated_at = ${NOW} WHERE id = ?`
    ).run(summary, id);
  },

  setActive(id: number): void {
    db.prepare(
      `UPDATE conversations SET status = 'ATIVA', redirect_summary = NULL, updated_at = ${NOW} WHERE id = ?`
    ).run(id);
  },

  touch(id: number): void {
    db.prepare(`UPDATE conversations SET updated_at = ${NOW} WHERE id = ?`).run(id);
  },
};
