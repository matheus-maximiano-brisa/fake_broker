import { AppError } from '../shared/errors';
import { conversationRepository } from '../repositories/conversation.repository';
import { contactRepository } from '../repositories/contact.repository';
import { messageRepository } from '../repositories/message.repository';
import { conversationService } from './conversation.service';
import { webhookService } from './webhook.service';
import type { MessageRecord, WebhookPort, WebhookResult } from './contracts';

let webhookPort: WebhookPort = webhookService;

/** Permite trocar a implementacao (ex.: dobles em verificacoes). */
export function setWebhookPort(port: WebhookPort): void {
  webhookPort = port;
}

class MessageService {
  history(contactId: number): MessageRecord[] {
    if (!contactRepository.findById(contactId)) {
      throw new AppError('CONTACT_NOT_FOUND', 404, 'Contato nao encontrado');
    }
    const conversation = conversationRepository.findByContactId(contactId);
    return conversation ? messageRepository.listByConversation(conversation.id) : [];
  }

  async replyAsContact(
    contactId: number,
    content: string
  ): Promise<{ message: MessageRecord; webhook: WebhookResult }> {
    if (!contactRepository.findById(contactId)) {
      throw new AppError('CONTACT_NOT_FOUND', 404, 'Contato nao encontrado');
    }
    const message = conversationService.registerInbound(contactId, content);
    let webhook: WebhookResult;
    try {
      webhook = await webhookPort.deliver(contactId, content);
    } catch (error) {
      webhook = {
        delivered: false,
        error: error instanceof Error ? error.message : 'Falha ao entregar webhook',
      };
    }
    return { message, webhook };
  }
}

export const messageService = new MessageService();
