import { Router } from 'express';
import { validate } from '../middlewares/validate';
import {
  contactIdParamsSchema,
  createContactSchema,
  listContactsQuerySchema,
  updateContactSchema,
} from '../../schemas/contact.schema';
import { replyAsContactSchema } from '../../schemas/contact-message.schema';
import { contactService } from '../../services/contact.service';
import { conversationService } from '../../services/conversation.service';
import { messageService } from '../../services/message.service';

export const router = Router();

router.get('/contacts', validate({ query: listContactsQuerySchema }), (req, res) => {
  res.json(contactService.list(req.query));
});

router.post('/contacts', validate({ body: createContactSchema }), (req, res) => {
  const contact = contactService.create(req.body);
  res.status(201).json(contactService.getDetail(contact.id));
});

router.get('/contacts/:id', validate({ params: contactIdParamsSchema }), (req, res) => {
  res.json(contactService.getDetail(Number(req.params.id)));
});

router.put(
  '/contacts/:id',
  validate({ params: contactIdParamsSchema, body: updateContactSchema }),
  (req, res) => {
    const contact = contactService.update(Number(req.params.id), req.body);
    res.json(contactService.getDetail(contact.id));
  }
);

router.delete('/contacts/:id', validate({ params: contactIdParamsSchema }), (req, res) => {
  contactService.remove(Number(req.params.id));
  res.status(204).send();
});

router.get('/contacts/:id/messages', validate({ params: contactIdParamsSchema }), (req, res) => {
  res.json(messageService.history(Number(req.params.id)));
});

router.post(
  '/contacts/:id/messages',
  validate({ params: contactIdParamsSchema, body: replyAsContactSchema }),
  async (req, res) => {
    const result = await messageService.replyAsContact(Number(req.params.id), req.body.content);
    res.status(201).json(result);
  }
);

router.post(
  '/contacts/:id/redirect/clear',
  validate({ params: contactIdParamsSchema }),
  (req, res) => {
    const contactId = Number(req.params.id);
    contactService.getDetail(contactId); // 404 se inexistente
    const { closed } = conversationService.clearRedirect(contactId);
    res.json({ ...contactService.getDetail(contactId), closed });
  }
);
