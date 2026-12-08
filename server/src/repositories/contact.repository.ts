import { db } from '../db/connection';
import type { ContactRecord } from '../services/contracts';

interface ContactRow {
  id: number;
  name: string;
  phone: string;
  document: string;
  email: string;
}

export interface ContactFilters {
  name?: string;
  phone?: string;
  id?: number;
}

function toRecord(row: ContactRow): ContactRecord {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    document: row.document,
    email: row.email,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export const contactRepository = {
  findById(id: number): ContactRecord | undefined {
    const row = db
      .prepare('SELECT id, name, phone, document, email FROM contacts WHERE id = ?')
      .get(id) as ContactRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  findByPhone(phone: string): ContactRecord | undefined {
    const row = db
      .prepare('SELECT id, name, phone, document, email FROM contacts WHERE phone = ?')
      .get(phone) as ContactRow | undefined;
    return row ? toRecord(row) : undefined;
  },

  list(filters: ContactFilters = {}): ContactRecord[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters.id !== undefined) {
      conditions.push('id = ?');
      params.push(filters.id);
    }
    if (filters.name) {
      conditions.push("name LIKE ? ESCAPE '\\' COLLATE NOCASE");
      params.push(`%${escapeLike(filters.name)}%`);
    }
    if (filters.phone) {
      const digits = filters.phone.replace(/\D/g, '');
      if (digits) {
        conditions.push("phone LIKE ? ESCAPE '\\'");
        params.push(`%${digits}%`);
      }
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT id, name, phone, document, email FROM contacts ${where} ORDER BY id DESC`)
      .all(...params) as ContactRow[];
    return rows.map(toRecord);
  },

  insert(input: { name: string; phone: string; document: string; email: string }): number {
    const result = db
      .prepare('INSERT INTO contacts (name, phone, document, email) VALUES (?, ?, ?, ?)')
      .run(input.name, input.phone, input.document, input.email);
    return Number(result.lastInsertRowid);
  },

  update(
    id: number,
    fields: { name?: string; phone?: string; document?: string; email?: string }
  ): void {
    const sets: string[] = [];
    const params: Array<string | number> = [];
    for (const key of ['name', 'phone', 'document', 'email'] as const) {
      const value = fields[key];
      if (value !== undefined) {
        sets.push(`${key} = ?`);
        params.push(value);
      }
    }
    if (!sets.length) return;
    db.prepare(`UPDATE contacts SET ${sets.join(', ')} WHERE id = ?`).run(...params, id);
  },

  delete(id: number): boolean {
    return db.prepare('DELETE FROM contacts WHERE id = ?').run(id).changes > 0;
  },
};
