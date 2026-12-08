import { db } from '../db/connection';
import { AppError } from '../shared/errors';
import { contactRepository, type ContactFilters } from '../repositories/contact.repository';
import {
  conversationRepository,
  type ConversationRecord,
} from '../repositories/conversation.repository';
import { protocolRepository } from '../repositories/protocol.repository';
import type { CreateContactInput, UpdateContactInput } from '../schemas/contact.schema';
import type { ContactRecord, ContactsPort, ConversationStatus, ProtocolRecord } from './contracts';

export interface ContactDetail extends ContactRecord {
  conversationStatus: ConversationStatus;
  redirectSummary: string | null;
  protocols: ProtocolRecord[];
}

function isUniquePhoneViolation(error: unknown): boolean {
  const e = error as { code?: string; message?: string };
  return (
    e?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    (e?.code === 'SQLITE_CONSTRAINT' && /contacts\.phone/.test(e.message ?? ''))
  );
}

function phoneConflict(): AppError {
  return new AppError('PHONE_CONFLICT', 409, 'Ja existe contato com este telefone');
}

function notFound(): AppError {
  return new AppError('CONTACT_NOT_FOUND', 404, 'Contato nao encontrado');
}

/** Cria contato e conversa ATIVA na mesma transacao. */
const createWithConversation = db.transaction((input: CreateContactInput): number => {
  const id = contactRepository.insert(input);
  conversationRepository.insert(id);
  return id;
});

class ContactService implements ContactsPort {
  list(filters: ContactFilters = {}): ContactRecord[] {
    return contactRepository.list(filters);
  }

  findById(id: number): ContactRecord | undefined {
    return contactRepository.findById(id);
  }

  findByPhone(phone: string): ContactRecord | undefined {
    return contactRepository.findByPhone(phone);
  }

  getDetail(id: number): ContactDetail {
    const contact = contactRepository.findById(id);
    if (!contact) throw notFound();
    const conversation = conversationRepository.findByContactId(id) as ConversationRecord;
    return {
      ...contact,
      conversationStatus: conversation.status,
      redirectSummary: conversation.redirectSummary,
      protocols: protocolRepository.listByConversation(conversation.id),
    };
  }

  create(input: CreateContactInput): ContactRecord {
    if (contactRepository.findByPhone(input.phone)) throw phoneConflict();
    try {
      const id = createWithConversation(input);
      return contactRepository.findById(id) as ContactRecord;
    } catch (error) {
      if (isUniquePhoneViolation(error)) throw phoneConflict();
      throw error;
    }
  }

  ensureByPhone(input: { phone: string; name?: string; document?: string; email?: string }): {
    contact: ContactRecord;
    created: boolean;
  } {
    const existing = contactRepository.findByPhone(input.phone);
    if (existing) return { contact: existing, created: false };
    const id = createWithConversation({
      phone: input.phone,
      name: input.name ?? '',
      document: input.document ?? '',
      email: input.email ?? '',
    });
    return { contact: contactRepository.findById(id) as ContactRecord, created: true };
  }

  /** Atualiza apenas campos informados; telefone so muda via PUT admin (`update`). */
  updateById(
    id: number,
    fields: { name?: string; document?: string; email?: string }
  ): ContactRecord {
    if (!contactRepository.findById(id)) throw notFound();
    contactRepository.update(id, fields);
    return contactRepository.findById(id) as ContactRecord;
  }

  update(id: number, input: UpdateContactInput): ContactRecord {
    if (!contactRepository.findById(id)) throw notFound();
    if (input.phone !== undefined) {
      const owner = contactRepository.findByPhone(input.phone);
      if (owner && owner.id !== id) throw phoneConflict();
    }
    try {
      contactRepository.update(id, input);
    } catch (error) {
      if (isUniquePhoneViolation(error)) throw phoneConflict();
      throw error;
    }
    return contactRepository.findById(id) as ContactRecord;
  }

  remove(id: number): void {
    if (!contactRepository.delete(id)) throw notFound();
  }
}

export const contactService = new ContactService();
