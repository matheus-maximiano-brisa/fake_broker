import { env } from '../config/env';
import { settingsRepository } from '../repositories/settings.repository';
import { webhookContextRepository } from '../repositories/webhook-context.repository';
import type { WebhookPort, WebhookResult } from './contracts';

function describeError(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as { cause?: { message?: string } }).cause?.message;
    return cause ? `${error.name}: ${error.message} (${cause})` : `${error.name}: ${error.message}`;
  }
  return String(error);
}

export const webhookService: WebhookPort = {
  async deliver(contactId: number, message: string, file?: string): Promise<WebhookResult> {
    try {
      const context = webhookContextRepository.findByContactId(contactId);
      if (context?.status === 'REDIRECIONADA') {
        return { delivered: false, skipped: 'REDIRECIONADA' };
      }

      const url = (settingsRepository.get('webhook_url') ?? '').trim();
      if (!url) return { delivered: false, skipped: 'NO_URL' };
      if (!context) return { delivered: false, error: `Contato ${contactId} nao encontrado` };

      const secret = settingsRepository.get('webhook_secret') ?? '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (secret) headers.Authorization = secret;

      const { contact } = context;
      const response = await fetch(url, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(env.WEBHOOK_TIMEOUT_MS),
        body: JSON.stringify({
          contact: {
            id: String(contact.id),
            name: contact.name,
            document: contact.document ?? '',
            channel: { phone: contact.phone, email: contact.email ?? '' },
          },
          message,
          // URL assinada quando a mensagem tem midia; texto segue com "".
          file: file ?? '',
        }),
      });

      if (response.status === 200) return { delivered: true, status: 200 };
      return { delivered: false, status: response.status };
    } catch (error) {
      return { delivered: false, error: describeError(error) };
    }
  },
};
