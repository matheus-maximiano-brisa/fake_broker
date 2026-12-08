import { Router } from 'express';
import type {
  ContactsPort,
  ConversationsPort,
  RenderTemplate,
  TemplatesPort,
} from '../../services/contracts';
import { messageSchema, type MessageInput } from '../../schemas/message.schema';
import { contactService } from '../../services/contact.service';
import { conversationService } from '../../services/conversation.service';
import { templatesPort } from '../../services/template.service';
import { renderTemplate } from '../../shared/template-render';
import { AppError } from '../../shared/errors';
import { normalizePhone } from '../../shared/phone';
import { bearerAuth } from '../middlewares/bearer-auth';
import { validate } from '../middlewares/validate';

export interface MessageDeps {
  contacts: ContactsPort;
  conversations: ConversationsPort;
  templates: TemplatesPort;
  renderTemplate: RenderTemplate;
}

export type ContactsConversationsDeps = Pick<MessageDeps, 'contacts' | 'conversations'>;

// Defaults apontam para os singletons reais (contacts-conversations / templates-module).
export function loadDefaultContactsConversations(): ContactsConversationsDeps {
  return { contacts: contactService, conversations: conversationService };
}

export function loadDefaultMessageDeps(): MessageDeps {
  return { ...loadDefaultContactsConversations(), templates: templatesPort, renderTemplate };
}

function resolveContent(input: MessageInput, deps: MessageDeps) {
  if (input.templateName == null || input.templateName.trim() === '') {
    return { content: input.text, templateName: undefined };
  }
  const template = deps.templates.findByName(input.templateName);
  if (!template) {
    throw new AppError(
      'TEMPLATE_NOT_FOUND',
      400,
      `Template "${input.templateName}" nao encontrado`
    );
  }
  try {
    return {
      content: deps.renderTemplate(template.text, input.templateParameters ?? []),
      templateName: template.name,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('VALIDATION_ERROR', 400, (error as Error).message);
  }
}

export function createMessageRouter(deps?: Partial<MessageDeps>): Router {
  const router = Router();
  let resolved: MessageDeps | undefined;
  const getDeps = (): MessageDeps => {
    if (!resolved) {
      resolved = { ...loadDefaultMessageDeps(), ...deps };
    }
    return resolved;
  };
  // Evita carregar defaults quando todas as dependencias foram injetadas.
  const injected =
    deps?.contacts && deps.conversations && deps.templates && deps.renderTemplate
      ? (deps as MessageDeps)
      : undefined;

  router.post('/api/v1/message', bearerAuth, validate({ body: messageSchema }), (req, res) => {
    const d = injected ?? getDeps();
    const input = req.body as MessageInput;

    // 1) Template primeiro: erros de template nao podem deixar contato/mensagem orfaos.
    const { content, templateName } = resolveContent(input, d);

    // 2) Contato
    const phone = normalizePhone(input.destination.countryCode, input.destination.phoneNumber);
    const name = input.contact.name.trim();
    const { contact, created } = d.contacts.ensureByPhone({
      phone,
      ...(name ? { name } : {}),
    });
    if (!created && input.contact.updateIfExists === true && name) {
      d.contacts.updateById(contact.id, { name });
    }

    // 3) Mensagem OUTBOUND (abre protocolo se necessario)
    d.conversations.registerOutbound(contact.id, {
      content,
      ...(templateName ? { templateName } : {}),
    });

    res.status(200).json({ status: 'sent' });
  });

  return router;
}

export const router = createMessageRouter();
