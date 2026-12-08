import { Router } from 'express';
import { validate } from '../middlewares/validate';
import {
  templateBodySchema,
  templateIdParamsSchema,
  templateListQuerySchema,
} from '../../schemas/template.schema';
import { templateService } from '../../services/template.service';

export const router = Router();

router.get('/templates', validate({ query: templateListQuerySchema }), (req, res) => {
  const { search } = req.query as { search?: string };
  res.json(templateService.list(search));
});

router.post('/templates', validate({ body: templateBodySchema }), (req, res) => {
  res.status(201).json(templateService.create(req.body));
});

router.get('/templates/:id', validate({ params: templateIdParamsSchema }), (req, res) => {
  res.json(templateService.get(Number(req.params.id)));
});

router.put(
  '/templates/:id',
  validate({ params: templateIdParamsSchema, body: templateBodySchema }),
  (req, res) => {
    res.json(templateService.update(Number(req.params.id), req.body));
  }
);

router.delete('/templates/:id', validate({ params: templateIdParamsSchema }), (req, res) => {
  templateService.remove(Number(req.params.id));
  res.status(204).send();
});
