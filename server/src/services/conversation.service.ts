import { db } from '../db/connection';
import { AppError } from '../shared/errors';
import { contactRepository } from '../repositories/contact.repository';
import {
  conversationRepository,
  type ConversationRecord,
} from '../repositories/conversation.repository';
import { messageRepository } from '../repositories/message.repository';
import { protocolRepository } from '../repositories/protocol.repository';
import type { ConversationsPort, MessageRecord, ProtocolRecord } from './contracts';

function conversationOf(contactId: number): ConversationRecord {
  const conversation = conversationRepository.findByContactId(contactId);
  if (!conversation) {
    throw new AppError('CONTACT_NOT_FOUND', 404, 'Contato nao encontrado');
  }
  return conversation;
}

const clearRedirectTx = db.transaction((conversation: ConversationRecord): { closed: number } => {
  conversationRepository.setActive(conversation.id);
  const closed = protocolRepository.closeAllOpen(conversation.id);
  return { closed };
});

const registerOutboundTx = db.transaction(
  (
    conversation: ConversationRecord,
    input: { content: string; templateName?: string }
  ): { message: MessageRecord; protocol: ProtocolRecord } => {
    const protocol =
      protocolRepository.findOpenByConversation(conversation.id) ??
      protocolRepository.open(conversation.id);
    // Mensagem de saida e registrada mesmo com conversa REDIRECIONADA (design decisao 2).
    const message = messageRepository.insert({
      conversationId: conversation.id,
      protocolId: protocol.id,
      direction: 'OUTBOUND',
      content: input.content,
      templateName: input.templateName ?? null,
    });
    conversationRepository.touch(conversation.id);
    return { message, protocol };
  }
);

class ConversationService implements ConversationsPort {
  registerOutbound(
    contactId: number,
    input: { content: string; templateName?: string }
  ): { message: MessageRecord; protocol: ProtocolRecord } {
    return registerOutboundTx(conversationOf(contactId), input);
  }

  /**
   * Registra mensagem INBOUND (resposta como contato). Bloqueia com 409 se REDIRECIONADA.
   * Usa o protocolo ABERTO mais recente; sem protocolo, protocol_id fica nulo.
   */
  registerInbound(contactId: number, content: string): MessageRecord {
    const conversation = conversationOf(contactId);
    if (conversation.status === 'REDIRECIONADA') {
      throw new AppError(
        'CONVERSATION_REDIRECTED',
        409,
        'Conversa redirecionada para atendimento humano'
      );
    }
    const protocol = protocolRepository.findOpenByConversation(conversation.id);
    const message = messageRepository.insert({
      conversationId: conversation.id,
      protocolId: protocol?.id ?? null,
      direction: 'INBOUND',
      content,
    });
    conversationRepository.touch(conversation.id);
    return message;
  }

  registerRedirect(contactId: number, summary: string): void {
    const conversation = conversationOf(contactId);
    conversationRepository.setRedirected(conversation.id, summary);
  }

  /** Idempotente: encerra todos os protocolos ABERTOS. */
  finish(contactId: number): { closed: number } {
    const conversation = conversationOf(contactId);
    return { closed: protocolRepository.closeAllOpen(conversation.id) };
  }

  /** Remove o redirect e encerra protocolos abertos de forma atomica. */
  clearRedirect(contactId: number): { closed: number } {
    return clearRedirectTx(conversationOf(contactId));
  }

  /** Idempotente: protocolo ja encerrado retorna sem alterar closed_at. */
  closeProtocol(protocolId: number): ProtocolRecord {
    const protocol = protocolRepository.findById(protocolId);
    if (!protocol) {
      throw new AppError('PROTOCOL_NOT_FOUND', 404, 'Protocolo nao encontrado');
    }
    if (protocol.status === 'ABERTO') protocolRepository.close(protocolId);
    return protocolRepository.findById(protocolId) as ProtocolRecord;
  }

  contactExists(contactId: number): boolean {
    return contactRepository.findById(contactId) !== undefined;
  }
}

export const conversationService = new ConversationService();
