import { Router } from 'express';
import { env } from '../../config/env';
import { loginSchema } from '../../schemas/login.schema';
import { validate } from '../middlewares/validate';

export const router = Router();

// Login simulado: nao valida credenciais, devolve o token fixo.
router.post('/v1/login', validate({ body: loginSchema }), (_req, res) => {
  res.status(200).json({ access_token: env.FAKE_TOKEN, token_type: 'Bearer' });
});
