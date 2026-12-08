import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { IonNotificationService } from '@brisanet/ion';
import { catchError, throwError } from 'rxjs';
import { ApiError, ApiErrorBody } from '../../http/api-error';
import errorTitles from './error-titles.json';

const errorToTitleMap: Record<number, string> = errorTitles as Record<number, string>;

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notification = inject(IonNotificationService);

  return next(req).pipe(
    catchError((response: HttpErrorResponse) => {
      if (response.status === 0) {
        const message = 'O servidor nao esta acessivel. Verifique a conexao e tente novamente.';
        notification.error('Servidor indisponivel', message);
        return throwError(() => new ApiError(0, 'NETWORK_ERROR', message));
      }

      const body = response.error as Partial<ApiErrorBody> | null;
      const code = body?.error?.code ?? 'UNKNOWN_ERROR';
      const message = body?.error?.message ?? response.message ?? '';
      const title = errorToTitleMap[response.status] || 'Erro ao processar solicitacao';

      notification.error(title, message);
      return throwError(() => new ApiError(response.status, code, message, body?.error?.details));
    })
  );
};
