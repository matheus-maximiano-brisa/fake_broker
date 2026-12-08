import { db } from '../db/connection';
import type { ProtocolRecord } from '../services/contracts';

interface ProtocolRow {
  id: number;
  conversation_id: number;
  status: 'ABERTO' | 'ENCERRADO';
  opened_at: string;
  closed_at: string | null;
}

function toRecord(row: ProtocolRow): ProtocolRecord {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    status: row.status,
    openedAt: row.opened_at,
    closedAt: row.closed_at,
  };
}

export const protocolRepository = {
  findById(id: number): ProtocolRecord | undefined {
    const row = db.prepare('SELECT * FROM protocols WHERE id = ?').get(id) as
      ProtocolRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  findOpenByConversation(conversationId: number): ProtocolRecord | undefined {
    const row = db
      .prepare(
        "SELECT * FROM protocols WHERE conversation_id = ? AND status = 'ABERTO' ORDER BY id DESC LIMIT 1"
      )
      .get(conversationId) as ProtocolRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  listByConversation(conversationId: number): ProtocolRecord[] {
    const rows = db
      .prepare('SELECT * FROM protocols WHERE conversation_id = ? ORDER BY id DESC')
      .all(conversationId) as ProtocolRow[];
    return rows.map(toRecord);
  },

  open(conversationId: number): ProtocolRecord {
    const result = db
      .prepare("INSERT INTO protocols (conversation_id, status) VALUES (?, 'ABERTO')")
      .run(conversationId);
    return this.findById(Number(result.lastInsertRowid)) as ProtocolRecord;
  },

  close(id: number): void {
    db.prepare(
      "UPDATE protocols SET status = 'ENCERRADO', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND status = 'ABERTO'"
    ).run(id);
  },

  closeAllOpen(conversationId: number): number {
    return db
      .prepare(
        "UPDATE protocols SET status = 'ENCERRADO', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE conversation_id = ? AND status = 'ABERTO'"
      )
      .run(conversationId).changes;
  },
};
