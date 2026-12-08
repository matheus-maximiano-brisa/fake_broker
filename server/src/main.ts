import { env } from './config/env';
import { initDatabase } from './db/connection';
import { createApp } from './app';

initDatabase();

createApp().listen(env.PORT, () => {
  console.log(`fake_broker server escutando na porta ${env.PORT}`);
});
