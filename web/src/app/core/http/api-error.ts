export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Erro tipado propagado as features pelo interceptor de erro. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
