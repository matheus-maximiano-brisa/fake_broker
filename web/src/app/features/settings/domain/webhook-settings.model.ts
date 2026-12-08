export interface WebhookSettings {
  url: string;
  secretConfigured: boolean;
  secret: string;
}

export interface WebhookSettingsInput {
  url: string;
  secret: string;
}

/** Valida URL http(s) ou vazia (desabilita o envio). */
export function isValidWebhookUrl(value: string): boolean {
  const url = value.trim();
  if (url === '') return true;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}
