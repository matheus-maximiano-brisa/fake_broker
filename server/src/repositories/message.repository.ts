import { db } from '../db/connection';
import type { MessageRecord } from '../services/contracts';

interface MessageRow {
  id: number;
  conversation_id: number;
  protocol_id: number | null;
  direction: 'OUTBOUND' | 'INBOUND';
  content: string;
  template_name: string | null;
  created_at: string;
}

function toRecord(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    protocolId: row.protocol_id,
    direction: row.direction,
    content: row.content,
    templateName: row.template_name,
    createdAt: row.created_at,
  };
}

export const messageRepository = {
  findById(id: number): MessageRecord | undefined {
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as MessageRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  listByConversation(conversationId: number): MessageRecord[] {
    const rows = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, id ASC')
      .all(conversationId) as MessageRow[];
    return rows.map(toRecord);
  },

  insert(input: {
    conversationId: number;
    protocolId: number | null;
    direction: 'OUTBOUND' | 'INBOUND';
    content: string;
    templateName?: string | null;
  }): MessageRecord {
    const result = db
      .prepare(
        'INSERT INTO messages (conversation_id, protocol_id, direction, content, template_name) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        input.conversationId,
        input.protocolId,
        input.direction,
        input.content,
        input.templateName ?? null
      );
    return this.findById(Number(result.lastInsertRowid)) as MessageRecord;
  },
};
