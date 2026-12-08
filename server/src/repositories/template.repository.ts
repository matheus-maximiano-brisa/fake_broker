import { db } from '../db/connection';
import type { TemplateRecord } from '../services/contracts';

interface TemplateRow {
  id: number;
  name: string;
  text: string;
  parameters: string;
}

function toRecord(row: TemplateRow): TemplateRecord {
  return { id: row.id, name: row.name, text: row.text, parameters: JSON.parse(row.parameters) };
}

export interface TemplateInput {
  name: string;
  text: string;
  parameters: string[];
}

export const templateRepository = {
  list(search?: string): TemplateRecord[] {
    const rows = search
      ? (db
          .prepare(
            "SELECT id, name, text, parameters FROM templates WHERE name LIKE ? ESCAPE '\\' ORDER BY name"
          )
          .all(`%${search.replace(/[\\%_]/g, '\\$&')}%`) as TemplateRow[])
      : (db
          .prepare('SELECT id, name, text, parameters FROM templates ORDER BY name')
          .all() as TemplateRow[]);
    return rows.map(toRecord);
  },

  findById(id: number): TemplateRecord | undefined {
    const row = db
      .prepare('SELECT id, name, text, parameters FROM templates WHERE id = ?')
      .get(id) as TemplateRow | undefined;
    return row && toRecord(row);
  },

  findByName(name: string): TemplateRecord | undefined {
    const row = db
      .prepare('SELECT id, name, text, parameters FROM templates WHERE name = ?')
      .get(name) as TemplateRow | undefined;
    return row && toRecord(row);
  },

  insert(input: TemplateInput): number {
    const result = db
      .prepare('INSERT INTO templates (name, text, parameters) VALUES (?, ?, ?)')
      .run(input.name, input.text, JSON.stringify(input.parameters));
    return Number(result.lastInsertRowid);
  },

  update(id: number, input: TemplateInput): boolean {
    const result = db
      .prepare('UPDATE templates SET name = ?, text = ?, parameters = ? WHERE id = ?')
      .run(input.name, input.text, JSON.stringify(input.parameters), id);
    return result.changes > 0;
  },

  remove(id: number): boolean {
    return db.prepare('DELETE FROM templates WHERE id = ?').run(id).changes > 0;
  },
};
