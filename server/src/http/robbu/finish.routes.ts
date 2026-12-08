import { Router } from 'express';
import { finishSchema, type FinishInput } from '../../schemas/finish.schema';
import { bearerAuth } from '../middlewares/bearer-auth';
import { validate } from '../middlewares/validate';
import { loadDefaultContactsConversations, type ContactsConversationsDeps } from './message.routes';
import { resolveContact } from './resolve-contact';

export function createFinishRouter(deps?: Partial<ContactsConversationsDeps>): Router {
  const router = Router();
  let resolved: ContactsConversationsDeps | undefined;
  const getDeps = () => (resolved ??= { ...loadDefaultContactsConversations(), ...deps });

  router.post('/api/v1/finish', bearerAuth, validate({ body: finishSchema }), (req, res) => {
    const { contacts, conversations } = getDeps();
    const contact = resolveContact(contacts, req.body as FinishInput);
    // Contato inexistente: no-op idempotente.
    if (contact) conversations.finish(contact.id);
    res.status(204).send();
  });

  return router;
}

export const router = createFinishRouter();
