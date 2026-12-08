import express from 'express';
import { adminRouter } from './http/admin';
import { robbuRouter } from './http/robbu';
import { errorHandler } from './http/middlewares/error-handler';

// Arquivo congelado: nao registrar rotas de modulo aqui; use os stubs *.routes.ts.
export function createApp() {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/admin', adminRouter);
  app.use('/', robbuRouter);

  app.use(errorHandler);
  return app;
}
