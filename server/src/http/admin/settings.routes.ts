import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { webhookSettingsSchema, type WebhookSettingsInput } from '../../schemas/settings.schema';
import { settingsRepository } from '../../repositories/settings.repository';

export const router = Router();

const URL_KEY = 'webhook_url';
const SECRET_KEY = 'webhook_secret';

function readWebhookSettings() {
  const secret = settingsRepository.get(SECRET_KEY) ?? '';
  return {
    url: settingsRepository.get(URL_KEY) ?? '',
    secretConfigured: secret !== '',
    secret,
  };
}

router.get('/settings/webhook', (_req, res) => {
  res.json(readWebhookSettings());
});

router.put('/settings/webhook', validate({ body: webhookSettingsSchema }), (req, res) => {
  const { url, secret } = req.body as WebhookSettingsInput;
  settingsRepository.set(URL_KEY, url);
  if (secret !== undefined) settingsRepository.set(SECRET_KEY, secret);
  res.json(readWebhookSettings());
});
