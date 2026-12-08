import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/api.service';
import {
  Contact,
  ContactDetail,
  ContactFilters,
  ContactMessage,
  ContactPayload,
  ReplyResult,
  Protocol,
} from '../domain/contact.model';

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly api = inject(ApiService);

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

  clearRedirect(id: number): Observable<ContactDetail & { closed: number }> {
    return this.api.post<ContactDetail & { closed: number }>(`contacts/${id}/redirect/clear`);
  }

  closeProtocol(protocolId: number): Observable<Protocol> {
    return this.api.post<Protocol>(`protocols/${protocolId}/close`);
  }
}
