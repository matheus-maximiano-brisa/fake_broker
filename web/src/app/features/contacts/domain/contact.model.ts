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
