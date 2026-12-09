import { db } from '../db/connection';
import type { MediaKind, MediaRecord } from '../services/contracts';

interface MediaRow {
  id: string;
  message_id: number;
  kind: MediaKind;
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  created_at: string;
}

function toRecord(row: MediaRow): MediaRecord {
  return {
    id: row.id,
    messageId: row.message_id,
    kind: row.kind,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    durationMs: row.duration_ms,
    createdAt: row.created_at,
  };
}

export const mediaRepository = {
  findById(id: string): MediaRecord | undefined {
    const row = db.prepare('SELECT * FROM media WHERE id = ?').get(id) as MediaRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  findByMessageIds(messageIds: number[]): Map<number, MediaRecord> {
    const result = new Map<number, MediaRecord>();
    if (messageIds.length === 0) return result;
    const placeholders = messageIds.map(() => '?').join(', ');
    const rows = db
      .prepare(`SELECT * FROM media WHERE message_id IN (${placeholders})`)
      .all(...messageIds) as MediaRow[];
    for (const row of rows) result.set(row.message_id, toRecord(row));
    return result;
  },

  insert(input: {
    id: string;
    messageId: number;
    kind: MediaKind;
    mimeType: string;
    sizeBytes: number;
    durationMs: number | null;
  }): MediaRecord {
    db.prepare(
      'INSERT INTO media (id, message_id, kind, mime_type, size_bytes, duration_ms) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(input.id, input.messageId, input.kind, input.mimeType, input.sizeBytes, input.durationMs);
    return this.findById(input.id) as MediaRecord;
  },
};
