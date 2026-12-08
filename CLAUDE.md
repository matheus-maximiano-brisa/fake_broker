# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Visão geral

Simulador local do Invenio Center / Robbu (Chatiat), usado para testar a integração do `chatiat-connect` sem o ambiente real. Monorepo sem git na raiz, com dois projetos independentes (cada um com seu `package.json`, ESLint, Prettier, Husky e Commitlint):

- `server/` — Express 5 + TypeScript + SQLite (`better-sqlite3`) + Zod. Node 20+.
- `web/` — Angular 21 (standalone, signals) + Ion Design System (`@brisanet/ion`) + Vitest.
- `docs/` — `solicitacao.md` (requisitos originais, RN1–RN4), `specs/` (PRD, Techspec e Roadmap) e `robbu-api-verificacao.md`.
- `openspec/` — specs por capacidade (`openspec/specs/*`) e changes (`openspec/changes/`, `archive/`). A skill `.claude/skills/openspec-parallel-apply` orquestra a implementação paralela das changes.

Idioma: documentação, comentários e specs estão em português (sem acentos nos arquivos do server).

## Comandos

Server (`cd server`):
```bash
npm install && cp .env.example .env   # FAKE_TOKEN é obrigatório e não pode ser vazio
npm run dev      # tsx watch, http://localhost:8080 (GET /health)
npm run build    # tsc + scripts/copy-assets.js (copia schema.sql para dist)
npm start        # node dist/main.js
npm run lint
npm run format
```

Web (`cd web`):
```bash
npm install
npm start        # ng serve em http://localhost:4200 (proxy.json: /admin/** -> localhost:8080)
npm run build
npm test         # ng test --no-watch (Vitest); um arquivo: npx ng test --no-watch --include='**/foo.spec.ts'
npm run lint
npm run format
```

**RN1:** o projeto não exige testes unitários; a validação é feita com chamadas reais do `chatiat-connect` e `curl`.

Commits seguem Conventional Commits (Commitlint via Husky em ambos os projetos).

## Arquitetura

### Server

Duas superfícies HTTP montadas em `src/app.ts`:
- `/admin/*` (`src/http/admin/`) — API consumida pelo front (contacts, templates, conversations, settings).
- `/` (`src/http/robbu/`) — API que imita a Robbu consumida pelo `chatiat-connect`: login, `POST /api/v1/message`, `/api/v1/redirect`, `/api/v1/finish`. Autenticação via `FAKE_TOKEN`.

Camadas: `routes` → `services` → `repositories` (SQL direto com better-sqlite3) com validação Zod em `schemas/` (middleware `validate`). Erros: lance `AppError(code, status, message)`; o `error-handler` responde `{ error: { code, message } }`.

Fluxo central: mensagem recebida em `/api/v1/message` → normaliza telefone (`shared/phone.ts`) → `ensureByPhone` cria/obtém contato (todo contato tem uma conversa) → renderiza template se houver (`shared/template-render.ts`) → registra mensagem e abre protocolo na primeira mensagem. Respostas do contato (simuladas pela UI) saem via `webhook.service.ts` (POST com segredo, URL/segredo em `settings`; `.env` apenas semeia, nunca sobrescreve valor salvo). Conversa `REDIRECIONADA` (atendimento humano) **não** dispara webhook (`skipped: 'REDIRECIONADA'`). Uma conversa tem vários protocolos (`ABERTO`/`ENCERRADO`).

Módulos conversam por portas tipadas em `src/services/contracts.ts` (`ContactsPort`, `ConversationsPort`, `WebhookPort`, etc.).

**Regra de ownership de arquivos (server):** são congelados `src/app.ts`, `src/http/admin/index.ts`, `src/http/robbu/index.ts`, `src/db/schema.sql` e `src/services/contracts.ts` (só mudam em change própria; `contracts.ts` aceita apenas adições, nunca remover/renomear). Cada módulo preenche apenas o seu `*.routes.ts` (exporta `router`) e cria arquivos próprios em `repositories/`, `services/`, `schemas/`. Mudança de schema exige change própria; `schema.sql` é DDL idempotente aplicado no boot.

### Web

Organização por features com Clean Architecture simplificada (`features/<feature>/{domain,data,presentation}`; o repositório/serviço trabalha direto com a entidade). `core/` (guards, interceptors, layouts, `ApiService` com prefixo `/admin`, `errorInterceptor` que converte erro HTTP em `ApiError` e notifica via Ion), `shared/` (componentes e utils como `formatPhone`/`formatDateTime`, sem regra de negócio). `app.routes.ts` redireciona `/` para `/contacts` e faz `loadChildren` de `contacts`, `templates` e `settings`; o menu lateral deriva de `data.title/icon` das rotas.

**Ownership (web):** `app.routes.ts`, `app.config.ts`, `core/**`, `shared/**` e o layout são congelados nas changes de feature (ajustes só aditivos). Cada feature edita apenas a própria pasta. A skill `web/.claude/skills/criar-crud` gera o scaffolding de um CRUD novo.

Convenções Angular (`web/.agent/rules/angular.md`): sem `standalone: true` explícito, `OnPush`, `input()/output()`, signals/`computed`, `inject()`, control flow nativo (`@if/@for`), Reactive Forms, `host` em vez de `@HostBinding/@HostListener`, `class`/`style` bindings em vez de `ngClass/ngStyle`, e AXE/WCAG AA.
