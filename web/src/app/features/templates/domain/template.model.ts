export interface Template {
  id: number;
  name: string;
  text: string;
  parameters: string[];
}

export interface TemplatePayload {
  name: string;
  text: string;
  parameters?: string[];
}

/** Marcador {{Nome}} (mesmo formato do servidor: shared/template-render.ts). */
const PLACEHOLDER = /\{\{\s*([\w-]+)\s*\}\}/g;

/** Extrai os parametros do texto, sem duplicatas e na ordem de aparicao. */
export function extractParameters(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(PLACEHOLDER)) {
    names.add(match[1]);
  }
  return [...names];
}
