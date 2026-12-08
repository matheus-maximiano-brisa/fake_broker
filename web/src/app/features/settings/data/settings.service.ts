import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/api.service';
import { WebhookSettings, WebhookSettingsInput } from '../domain/webhook-settings.model';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private api = inject(ApiService);

  getWebhook(): Observable<WebhookSettings> {
    return this.api.get<WebhookSettings>('settings/webhook');
  }

  saveWebhook(input: WebhookSettingsInput): Observable<WebhookSettings> {
    return this.api.put<WebhookSettings>('settings/webhook', input);
  }
}
