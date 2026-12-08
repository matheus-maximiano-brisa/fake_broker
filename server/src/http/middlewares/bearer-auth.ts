import type { RequestHandler } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors';

/** Exige `Authorization: Bearer <FAKE_TOKEN>`; caso contrario responde 401 UNAUTHORIZED. */
export const bearerAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  const match = typeof header === 'string' ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
  if (!match || match[1] !== env.FAKE_TOKEN) {
    next(new AppError('UNAUTHORIZED', 401, 'Token ausente ou invalido'));
    return;
  }
  next();
};
