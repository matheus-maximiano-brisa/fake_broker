import { Router } from 'express';
import { router as loginRouter } from './login.routes';
import { router as messageRouter } from './message.routes';
import { router as redirectRouter } from './redirect.routes';
import { router as finishRouter } from './finish.routes';
import { router as filesRouter } from './files.routes';

// Arquivo congelado: modulos preenchem apenas o conteudo do seu *.routes.ts.
export const robbuRouter = Router();

robbuRouter.use(loginRouter);
robbuRouter.use(messageRouter);
robbuRouter.use(redirectRouter);
robbuRouter.use(finishRouter);
robbuRouter.use(filesRouter);
