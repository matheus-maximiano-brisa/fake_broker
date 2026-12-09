import { HttpBackend, HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { ApiService } from '@core/api.service';
import {
  Contact,
  ContactDetail,
  ContactFilters,
  ContactMessage,
  ContactPayload,
  MediaKind,
  mediaUrl,
  ReplyResult,
  Protocol,
  WebhookResult,
} from '../domain/contact.model';

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly api = inject(ApiService);
  /**
   * Cliente sem interceptors: na checagem de disponibilidade um 404 e resultado esperado
   * ("Arquivo indisponivel"), nao erro para notificar pelo `errorInterceptor`.
   */
  private readonly silentHttp = new HttpClient(inject(HttpBackend));

  list(filters: ContactFilters = {}): Observable<Contact[]> {
    return this.api.get<Contact[]>('contacts', { ...filters });
  }

  get(id: number): Observable<ContactDetail> {
    return this.api.get<ContactDetail>(`contacts/${id}`);
  }

  create(payload: ContactPayload): Observable<ContactDetail> {
    return this.api.post<ContactDetail>('contacts', payload);
  }

  update(id: number, payload: ContactPayload): Observable<ContactDetail> {
    return this.api.put<ContactDetail>(`contacts/${id}`, payload);
  }

  remove(id: number): Observable<void> {
    return this.api.delete<void>(`contacts/${id}`);
  }

  messages(id: number): Observable<ContactMessage[]> {
    return this.api.get<ContactMessage[]>(`contacts/${id}/messages`);
  }

  reply(id: number, content: string): Observable<ReplyResult> {
    return this.api.post<ReplyResult>(`contacts/${id}/messages`, { content });
  }

  /** Envia midia como contato: corpo binario cru, `kind` na query. */
  sendMedia(id: number, blob: Blob, kind: MediaKind): Observable<ReplyResult> {
    return this.api.post<ReplyResult>(`contacts/${id}/messages/media?kind=${kind}`, blob);
  }

  /** Reenvia o webhook da mesma midia (nova assinatura), sem nova mensagem. */
  redeliver(messageId: number): Observable<WebhookResult> {
    return this.api.post<WebhookResult>(`messages/${messageId}/redeliver`);
  }

  /** `true` se o arquivo da midia ainda existe em disco (HEAD em `/admin/media/:id`). */
  mediaExists(mediaId: string): Observable<boolean> {
    return this.silentHttp.head(mediaUrl(mediaId), { observe: 'response' }).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  clearRedirect(id: number): Observable<ContactDetail & { closed: number }> {
    return this.api.post<ContactDetail & { closed: number }>(`contacts/${id}/redirect/clear`);
  }

  closeProtocol(protocolId: number): Observable<Protocol> {
    return this.api.post<Protocol>(`protocols/${protocolId}/close`);
  }
}
