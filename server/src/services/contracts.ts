// Contratos entre modulos (somente tipos/portas). Adicoes sao permitidas (aditivas); nao remover/renomear.

export type ConversationStatus = 'ATIVA' | 'REDIRECIONADA';
export interface ContactRecord {
  id: number;
  name: string;
  phone: string;
  document: string;
  email: string;
}
export interface ProtocolRecord {
  id: number;
  conversationId: number;
  status: 'ABERTO' | 'ENCERRADO';
  openedAt: string;
  closedAt: string | null;
}
export interface MessageRecord {
  id: number;
  conversationId: number;
  protocolId: number | null;
  direction: 'OUTBOUND' | 'INBOUND';
  content: string;
  templateName: string | null;
  createdAt: string;
}
export interface TemplateRecord {
  id: number;
  name: string;
  text: string;
  parameters: string[];
}
export interface TemplateParameter {
  parameterName: string;
  parameterValue: string;
}
export interface WebhookResult {
  delivered: boolean;
  skipped?: 'REDIRECIONADA' | 'NO_URL';
  status?: number;
  error?: string;
}

/** impl.: contacts-conversations */
export interface ContactsPort {
  findById(id: number): ContactRecord | undefined;
  findByPhone(phone: string): ContactRecord | undefined;
  ensureByPhone(input: { phone: string; name?: string; document?: string; email?: string }): {
    contact: ContactRecord;
    created: boolean;
  };
  /** usado por updateIfExists */
  updateById(
    id: number,
    fields: { name?: string; document?: string; email?: string }
  ): ContactRecord;
}

/** impl.: contacts-conversations */
export interface ConversationsPort {
  registerOutbound(
    contactId: number,
    input: { content: string; templateName?: string }
  ): { message: MessageRecord; protocol: ProtocolRecord };
  registerRedirect(contactId: number, summary: string): void;
  /** idempotente */
  finish(contactId: number): { closed: number };
}

/** impl.: templates-module */
export interface TemplatesPort {
  findByName(name: string): TemplateRecord | undefined;
}

/** impl.: templates-module (shared/template-render.ts) */
export type RenderTemplate = (text: string, params: TemplateParameter[]) => string;

/** impl.: webhook-settings */
export interface WebhookPort {
  deliver(contactId: number, message: string): Promise<WebhookResult>;
}
