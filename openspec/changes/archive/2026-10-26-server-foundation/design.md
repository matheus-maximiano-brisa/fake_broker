## Context

Techspec Global: repo unico, `web/` e `server/` independentes, camadas rotas -> servicos -> repositorios, SQLite via `better-sqlite3` sem ORM, Zod, `tsx watch`. O objetivo desta change e criar a base e **fixar contratos**, para que 4 changes de modulo (templates, contatos/conversas, webhook/settings, robbu-api) rodem em paralelo.

## Goals / Non-Goals

**Goals:**
- Esqueleto executavel (`npm run dev` sobe em `:8080`, cria o banco, responde `/health`).
- DDL completo desde ja (evita migracoes concorrentes entre changes).
- Pontos de extensao sem conflito de merge (stubs com caminho fixo).
- Contratos de servico tipados (`contracts.ts`).

**Non-Goals:**
- Nenhuma regra de negocio, rota de dominio ou repositorio (ficam nas changes de modulo).
- Testes unitarios (RN1), CI/CD, Docker.

## Decisions

**1. Stubs de roteamento com caminhos fixos.** `http/admin/index.ts` importa `contacts.routes`, `templates.routes`, `conversations.routes`, `settings.routes`; `http/robbu/index.ts` importa `login.routes`, `message.routes`, `redirect.routes`, `finish.routes`. Cada stub exporta um `Router()` vazio. Modulos substituem o conteudo do *seu* arquivo; ninguem edita o `index.ts`. Alternativa descartada: cada modulo registrar sua rota em `app.ts` (gera conflito de merge).

**2. DDL completo e unico em `schema.sql`.** Executado no boot com `CREATE TABLE IF NOT EXISTS`, `PRAGMA foreign_keys = ON`, `ON DELETE CASCADE` de `conversations`/`protocols`/`messages` a partir de `contacts`. Enums como `TEXT` + `CHECK`. Seed de `settings` (`webhook_url`, `webhook_secret`) a partir do env **somente se a chave nao existir**.

**3. Portas em `services/contracts.ts` (apenas tipos).**

```ts
export type ConversationStatus = 'ATIVA' | 'REDIRECIONADA';
export interface ContactRecord { id: number; name: string; phone: string; document: string; email: string }
export interface ProtocolRecord { id: number; conversationId: number; status: 'ABERTO' | 'ENCERRADO'; openedAt: string; closedAt: string | null }
export interface MessageRecord { id: number; conversationId: number; protocolId: number | null; direction: 'OUTBOUND' | 'INBOUND'; content: string; templateName: string | null; createdAt: string }
export interface TemplateRecord { id: number; name: string; text: string; parameters: string[] }
export interface TemplateParameter { parameterName: string; parameterValue: string }
export interface WebhookResult { delivered: boolean; skipped?: 'REDIRECIONADA' | 'NO_URL'; status?: number; error?: string }

export interface ContactsPort {                       // impl.: contacts-conversations
  findById(id: number): ContactRecord | undefined;
  findByPhone(phone: string): ContactRecord | undefined;
  ensureByPhone(input: { phone: string; name?: string; document?: string; email?: string }): { contact: ContactRecord; created: boolean };
  updateById(id: number, fields: { name?: string; document?: string; email?: string }): ContactRecord; // usado por updateIfExists
}
export interface ConversationsPort {                  // impl.: contacts-conversations
  registerOutbound(contactId: number, input: { content: string; templateName?: string }): { message: MessageRecord; protocol: ProtocolRecord };
  registerRedirect(contactId: number, summary: string): void;
  finish(contactId: number): { closed: number };      // idempotente
}
export interface TemplatesPort { findByName(name: string): TemplateRecord | undefined }          // impl.: templates-module
export type RenderTemplate = (text: string, params: TemplateParameter[]) => string;              // impl.: templates-module (shared/template-render.ts)
export interface WebhookPort { deliver(contactId: number, message: string): Promise<WebhookResult> } // impl.: webhook-settings
```

Cada servico exporta uma instancia singleton (`export const contactService: ContactsPort & {...}`), sem container de DI. Quem consome importa do arquivo do servico; enquanto o modulo dono nao estiver integrado, o consumidor desenvolve/verifica contra um duble local que implementa a porta.

**4. Erros.** `AppError(code, status, message)`; `error-handler` responde `{ error: { code, message, details? } }`. Erro de Zod -> `400 VALIDATION_ERROR`; `AppError` -> seu status; demais -> `500 INTERNAL_ERROR` com log. Rotas `204` nao usam corpo.

**5. `normalizePhone`.** `normalizePhone(countryCode, phoneNumber)` concatena digitos; `normalizeRawPhone(raw)` remove nao-digitos e prefixa `55` se nao iniciar com `55`. Heuristica simples (premissa do Techspec 6.3).

**6. Qualidade.** ESLint + Prettier + Husky/Commitlint copiados da config do `web/` (default do Techspec 11). Sem Vitest obrigatorio.

## Risks / Trade-offs

- [Mudanca de schema durante o paralelismo] -> DDL completo aqui; alteracoes exigem change propria e aviso as demais.
- [Contrato `contracts.ts` incompleto para algum modulo] -> adicionar membros e permitido (aditivo) por PR pequeno; nao remover/renomear.
- [Heuristica do prefixo `55` pode errar com numeros que ja comecam com 55 sem DDI] -> aceitavel para simulador; documentado.
