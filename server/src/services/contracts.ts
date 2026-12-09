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
  /** midia vinculada (change media-storage); ausente/null em mensagens de texto */
  media?: MediaRecord | null;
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
  /** `file`: URL assinada da midia (change media-storage); ausente = "" no payload */
  deliver(contactId: number, message: string, file?: string): Promise<WebhookResult>;
}

export type MediaKind = 'AUDIO' | 'FILE';
export interface MediaRecord {
  /** opaco (hex de 32 chars), usado no caminho /v2/file/<id> */
  id: string;
  messageId: number;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  /** somente audio */
  durationMs: number | null;
  createdAt: string;
}
export interface MediaInspection {
  kind: MediaKind;
  /** content-type real do arquivo (ex.: image/webp) */
  mimeType: string;
  /** extensao usada no nome do arquivo em MEDIA_DIR */
  extension: string;
  sizeBytes: number;
  durationMs: number | null;
}

/** impl.: media-storage */
export interface MediaPort {
  /** valida sem gravar: 413 MEDIA_TOO_LARGE, 400 INVALID_AUDIO */
  inspect(bytes: Buffer, kind: MediaKind): MediaInspection;
  save(input: { messageId: number; bytes: Buffer; kind: MediaKind }): MediaRecord;
  findById(id: string): MediaRecord | undefined;
  findByMessageIds(ids: number[]): Map<number, MediaRecord>;
  /** {FILE_PUBLIC_BASE_URL}/v2/file/<id>?exp=..&sig=.. */
  signedUrl(id: string): string;
}
