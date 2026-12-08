import { Router } from 'express';
import { normalizeRawPhone } from '../../shared/phone';
import { redirectSchema, type RedirectInput } from '../../schemas/redirect.schema';
import { bearerAuth } from '../middlewares/bearer-auth';
import { validate } from '../middlewares/validate';
import { loadDefaultContactsConversations, type ContactsConversationsDeps } from './message.routes';
import { resolveContact } from './resolve-contact';

export function createRedirectRouter(deps?: Partial<ContactsConversationsDeps>): Router {
  const router = Router();
  let resolved: ContactsConversationsDeps | undefined;
  const getDeps = () => (resolved ??= { ...loadDefaultContactsConversations(), ...deps });

  router.post('/api/v1/redirect', bearerAuth, validate({ body: redirectSchema }), (req, res) => {
    const { contacts, conversations } = getDeps();
    const body = req.body as RedirectInput;

    let contact = resolveContact(contacts, body);
    if (!contact) {
      // Decisao de design: contato inexistente e criado para nao quebrar o fluxo de teste.
      contact = contacts.ensureByPhone({
        phone: normalizeRawPhone(body.PhoneNumber),
        name: body.Name || undefined,
        document: body.CPFCNPJ || undefined,
        email: body.Email || undefined,
      }).contact;
    }

    conversations.registerRedirect(contact.id, body.ConversationSummary);
    res.status(204).send();
  });

  return router;
}

export const router = createRedirectRouter();
