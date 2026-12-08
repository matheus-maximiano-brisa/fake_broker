import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from '../config/env';

const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

function openDatabase(): Database.Database {
  if (env.DB_PATH !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(env.DB_PATH)), { recursive: true });
  }
  const database = new Database(env.DB_PATH);
  database.pragma('foreign_keys = ON');
  return database;
}

export const db = openDatabase();

/** Executa o DDL idempotente e faz o seed de settings somente se a chave nao existir. */
export function initDatabase(): void {
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));

  const seed = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  seed.run('webhook_url', env.WEBHOOK_URL);
  seed.run('webhook_secret', env.WEBHOOK_SECRET);
}
