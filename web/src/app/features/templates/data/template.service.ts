import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/api.service';
import { Template, TemplatePayload } from '../domain/template.model';

@Injectable({ providedIn: 'root' })
export class TemplateService {
  private readonly api = inject(ApiService);

  list(search?: string): Observable<Template[]> {
    return this.api.get<Template[]>('templates', { search });
  }

  get(id: number): Observable<Template> {
    return this.api.get<Template>(`templates/${id}`);
  }

  create(payload: TemplatePayload): Observable<Template> {
    return this.api.post<Template>('templates', payload);
  }

  update(id: number, payload: TemplatePayload): Observable<Template> {
    return this.api.put<Template>(`templates/${id}`, payload);
  }

  remove(id: number): Observable<void> {
    return this.api.delete<void>(`templates/${id}`);
  }
}
