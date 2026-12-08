import type { RenderTemplate, TemplateParameter } from '../services/contracts';
import { AppError } from './errors';

/** Codigo de erro usado pelo consumidor (robbu-api) quando o template nao existe. */
export const TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND';
export const MISSING_TEMPLATE_PARAMETER = 'MISSING_TEMPLATE_PARAMETER';

/** Formato do marcador: {{Nome}}. Unico ponto a alterar se o formato mudar. */
const PLACEHOLDER_SOURCE = String.raw`\{\{\s*([\w-]+)\s*\}\}`;

/** Extrai os nomes dos marcadores do texto, sem duplicatas e na ordem de aparicao. */
export function extractPlaceholders(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(new RegExp(PLACEHOLDER_SOURCE, 'g'))) {
    names.add(match[1]);
  }
  return [...names];
}

/** Substitui cada {{parameterName}} pelo parameterValue; parametro ausente -> 400. */
export const renderTemplate: RenderTemplate = (text: string, params: TemplateParameter[]) => {
  const values = new Map<string, string>(params.map((p) => [p.parameterName, p.parameterValue]));
  return text.replace(new RegExp(PLACEHOLDER_SOURCE, 'g'), (_match, name: string) => {
    const value = values.get(name);
    if (value === undefined) {
      throw new AppError(
        MISSING_TEMPLATE_PARAMETER,
        400,
        `Parametro de template ausente: ${name}`,
        { parameter: name }
      );
    }
    return value;
  });
};
