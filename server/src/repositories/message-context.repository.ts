import { db } from '../db/connection';

/** Leitura da change audio-reply: dono (contato) de uma mensagem, para a reentrega do webhook. */
export const messageContextRepository = {
  findContactIdByMessageId(messageId: number): number | undefined {
    const row = db
      .prepare(
        `SELECT v.contact_id AS contactId
           FROM messages m
           JOIN conversations v ON v.id = m.conversation_id
          WHERE m.id = ?`
      )
      .get(messageId) as { contactId: number } | undefined;
    return row?.contactId;
  },
};
