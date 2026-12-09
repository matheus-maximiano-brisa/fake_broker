import { Router } from 'express';
import { router as contactsRouter } from './contacts.routes';
import { router as templatesRouter } from './templates.routes';
import { router as conversationsRouter } from './conversations.routes';
import { router as settingsRouter } from './settings.routes';
import { router as mediaRouter } from './media.routes';

// Arquivo congelado: modulos preenchem apenas o conteudo do seu *.routes.ts.
export const adminRouter = Router();

adminRouter.use(contactsRouter);
adminRouter.use(templatesRouter);
adminRouter.use(conversationsRouter);
adminRouter.use(settingsRouter);
adminRouter.use(mediaRouter);
