import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { protocolIdParamsSchema } from '../../schemas/contact-message.schema';
import { conversationService } from '../../services/conversation.service';

export const router = Router();

router.post('/protocols/:id/close', validate({ params: protocolIdParamsSchema }), (req, res) => {
  res.json(conversationService.closeProtocol(Number(req.params.id)));
});
