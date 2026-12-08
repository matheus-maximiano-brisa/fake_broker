import { ZodError } from 'zod';
import { templateRepository } from '../repositories/template.repository';
import type { TemplateBody } from '../schemas/template.schema';
import { AppError } from '../shared/errors';
import { extractPlaceholders } from '../shared/template-render';
import type { TemplateRecord, TemplatesPort } from './contracts';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}

function nameConflict(name: string): AppError {
  return new AppError('TEMPLATE_NAME_CONFLICT', 409, `Ja existe um template com o nome "${name}"`);
}

/** Deriva `parameters` do texto ou valida que todo marcador do texto consta na lista enviada. */
function resolveParameters(body: TemplateBody): string[] {
  const placeholders = extractPlaceholders(body.text);
  if (!body.parameters) return placeholders;

  const declared = new Set(body.parameters);
  const missing = placeholders.filter((name) => !declared.has(name));
  if (missing.length > 0) {
    throw new ZodError([
      {
        code: 'custom',
        path: ['parameters'],
        message: `Marcadores do texto nao listados em parameters: ${missing.join(', ')}`,
      },
    ]);
  }
  return [...declared];
}

export const templateService = {
  list(search?: string): TemplateRecord[] {
    return templateRepository.list(search);
  },

  get(id: number): TemplateRecord {
    const template = templateRepository.findById(id);
    if (!template) throw new AppError('TEMPLATE_NOT_FOUND', 404, 'Template nao encontrado');
    return template;
  },

  create(body: TemplateBody): TemplateRecord {
    const parameters = resolveParameters(body);
    try {
      const id = templateRepository.insert({ name: body.name, text: body.text, parameters });
      return this.get(id);
    } catch (error) {
      if (isUniqueViolation(error)) throw nameConflict(body.name);
      throw error;
    }
  },

  update(id: number, body: TemplateBody): TemplateRecord {
    this.get(id);
    const parameters = resolveParameters(body);
    try {
      templateRepository.update(id, { name: body.name, text: body.text, parameters });
      return this.get(id);
    } catch (error) {
      if (isUniqueViolation(error)) throw nameConflict(body.name);
      throw error;
    }
  },

  remove(id: number): void {
    if (!templateRepository.remove(id)) {
      throw new AppError('TEMPLATE_NOT_FOUND', 404, 'Template nao encontrado');
    }
  },

  findByName(name: string): TemplateRecord | undefined {
    return templateRepository.findByName(name);
  },
};

/** Implementacao da porta consumida pelo robbu-api. */
export const templatesPort: TemplatesPort = {
  findByName: (name) => templateService.findByName(name),
};
