export type ConversationStatus = 'ATIVA' | 'REDIRECIONADA';

export interface Contact {
  id: number;
  name: string;
  phone: string;
  document: string;
  email: string;
}

export interface Protocol {
  id: number;
  conversationId: number;
  status: 'ABERTO' | 'ENCERRADO';
  openedAt: string;
  closedAt: string | null;
}

export interface ContactDetail extends Contact {
  conversationStatus: ConversationStatus;
  redirectSummary: string | null;
  protocols: Protocol[];
}

export interface ContactMessage {
  id: number;
  conversationId: number;
  protocolId: number | null;
  direction: 'OUTBOUND' | 'INBOUND';
  content: string;
  templateName: string | null;
  createdAt: string;
  /** midia da mensagem (`[arquivo]`); `null` em mensagens de texto */
  media?: MessageMedia | null;
}

export type MediaKind = 'AUDIO' | 'FILE';

export interface MessageMedia {
  id: string;
  messageId: number;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  /** somente audio */
  durationMs: number | null;
  createdAt: string;
}

/** Mesmo teto do server (MEDIA_MAX_BYTES). */
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;

/** URL da midia para a UI tocar/baixar (rota admin, sem assinatura). */
export function mediaUrl(mediaId: string): string {
  return `/admin/media/${mediaId}`;
}

/** Duracao em `m:ss`. */
export function formatDuration(ms: number | null | undefined): string {
  const totalSeconds = Math.max(0, Math.round((ms ?? 0) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Tamanho legivel (B, KB, MB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface WebhookResult {
  delivered: boolean;
  skipped?: 'REDIRECIONADA' | 'NO_URL';
  status?: number;
  error?: string;
}

export interface ReplyResult {
  message: ContactMessage;
  webhook: WebhookResult;
}

export interface ContactFilters {
  name?: string;
  phone?: string;
  id?: string;
}

export interface ContactPayload {
  name: string;
  phone: string;
  document: string;
  email: string;
}
