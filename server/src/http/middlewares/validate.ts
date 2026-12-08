import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/** Valida body/query/params com Zod; falhas viram ZodError tratado pelo error-handler (400). */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params) as typeof req.params;
      if (schemas.query) {
        // Em Express 5 req.query e um getter; sobrescrevemos na instancia com o valor parseado.
        setQuery(req, schemas.query.parse(req.query));
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

function setQuery(req: object, value: unknown): void {
  Object.defineProperty(req, 'query', { value, writable: true, configurable: true });
}
