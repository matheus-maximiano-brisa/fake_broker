import { db } from '../db/connection';
import { AppError } from '../shared/errors';
import { conversationRepository } from '../repositories/conversation.repository';
import { contactRepository } from '../repositories/contact.repository';
import { messageContextRepository } from '../repositories/message-context.repository';
import { messageRepository } from '../repositories/message.repository';
import { conversationService } from './conversation.service';
import { mediaService } from './media.service';
import { webhookService } from './webhook.service';
import type { MediaKind, MediaPort, MessageRecord, WebhookPort, WebhookResult } from './contracts';

/** Conteudo da mensagem de midia, igual ao que a Robbu entrega no webhook. */
export const MEDIA_MESSAGE_CONTENT = '[arquivo]';

let webhookPort: WebhookPort = webhookService;
const mediaPort: MediaPort = mediaService;

/** Permite trocar a implementacao (ex.: dobles em verificacoes). */
export function setWebhookPort(port: WebhookPort): void {
  webhookPort = port;
}

function contactNotFound(): AppError {
  return new AppError('CONTACT_NOT_FOUND', 404, 'Contato nao encontrado');
}

/** Webhook nunca vira erro HTTP: falhas vao no resultado. */
async function safeDeliver(
  contactId: number,
  message: string,
  file?: string
): Promise<WebhookResult> {
  try {
    return await webhookPort.deliver(contactId, message, file);
  } catch (error) {
    return {
      delivered: false,
      error: error instanceof Error ? error.message : 'Falha ao entregar webhook',
    };
  }
}

/** Mensagem INBOUND `[arquivo]` + midia na mesma transacao (409 nao deixa registro nem arquivo). */
const registerMediaTx = db.transaction(
  (contactId: number, bytes: Buffer, kind: MediaKind): MessageRecord => {
    const message = conversationService.registerInbound(contactId, MEDIA_MESSAGE_CONTENT);
    // `save` grava o arquivo e o remove se o insert falhar.
    const media = mediaPort.save({ messageId: message.id, bytes, kind });
    return { ...message, media };
  }
);

class MessageService {
  history(contactId: number): MessageRecord[] {
    if (!contactRepository.findById(contactId)) throw contactNotFound();
    const conversation = conversationRepository.findByContactId(contactId);
    if (!conversation) return [];
    const messages = messageRepository.listByConversation(conversation.id);
    const media = mediaPort.findByMessageIds(messages.map((message) => message.id));
    return messages.map((message) => ({ ...message, media: media.get(message.id) ?? null }));
  }

  async replyAsContact(
    contactId: number,
    content: string
  ): Promise<{ message: MessageRecord; webhook: WebhookResult }> {
    if (!contactRepository.findById(contactId)) throw contactNotFound();
    const message = conversationService.registerInbound(contactId, content);
    const webhook = await safeDeliver(contactId, content);
    return { message, webhook };
  }

  /**
   * Resposta do contato com midia. Ordem: valida o conteudo (400/413, sem efeito colateral) ->
   * contato (404) -> transacao mensagem + midia (409) -> webhook com a URL assinada.
   */
  async replyWithMedia(
    contactId: number,
    bytes: Buffer,
    kind: MediaKind
  ): Promise<{ message: MessageRecord; webhook: WebhookResult }> {
    // Valida antes do 404/409 (design: 400/413 sem efeito colateral). O `save` revalida por conta
    // propria (contrato do MediaPort); o parse extra de ate 5 MB e aceito para nao acoplar os dois.
    mediaPort.inspect(bytes, kind);
    if (!contactRepository.findById(contactId)) throw contactNotFound();
    const message = registerMediaTx(contactId, bytes, kind);
    const file = message.media ? mediaPort.signedUrl(message.media.id) : undefined;
    const webhook = await safeDeliver(contactId, MEDIA_MESSAGE_CONTENT, file);
    return { message, webhook };
  }

  /**
   * Reenvia o webhook da mesma midia (mesmo /v2/file/<id>, nova assinatura) sem registrar mensagem:
   * na Robbu a reentrega e a mesma mensagem do WhatsApp.
   */
  async redeliver(messageId: number): Promise<WebhookResult> {
    const message = messageRepository.findById(messageId);
    const contactId = messageContextRepository.findContactIdByMessageId(messageId);
    if (!message || contactId === undefined) {
      throw new AppError('MESSAGE_NOT_FOUND', 404, 'Mensagem nao encontrada');
    }
    const media = mediaPort.findByMessageIds([messageId]).get(messageId);
    if (message.direction !== 'INBOUND' || !media) {
      throw new AppError(
        'NOT_MEDIA_MESSAGE',
        400,
        'Mensagem nao e uma resposta do contato com midia'
      );
    }
    return safeDeliver(contactId, MEDIA_MESSAGE_CONTENT, mediaPort.signedUrl(media.id));
  }
}

export const messageService = new MessageService();
